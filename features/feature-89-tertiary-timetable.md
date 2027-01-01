# Feature: Timetable (draft, publish, view, withdraw; registration- or cohort-based projection; atomic room, staff and cohort reservation)

**Feature ID:** 89
**BrightPath feature:** BPB-TERTIARY-TIMETABLE
**Branch pattern:** `feature/89-tertiary-timetable`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A school or tertiary institution drafts and validates a school-local timetable as an immutable version, publishes it deliberately with atomic room/staff/cohort reservation, shows each learner and teacher only the currently authorized published version with its freshness, and withdraws or supersedes it, with the four operations independent and no draft ever shown as current.
**Graph tasks:** PRODUCT-D1-BPB-TERTIARY-TIMETABLE (spec) · PRODUCT-D2..D5-BPB-TERTIARY-TIMETABLE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-94](feature-94-workflow-contract.md) (transition contract, identifiers, typed errors); [feature-95](feature-95-workflow-files-offline-jobs.md) (lease-fenced publication notices and expiry jobs); [feature-96](feature-96-workflow-identity-enrolment.md) (learner membership); BPA-ACADEMIC-STRUCTURE and BPA-ACADEMIC-PUBLICATION (calendar, periods, assignments, published offering versions), BPB-TERTIARY-REGISTRATION (learner registrations that feed personal timetables), BPA-LOCALE-POLICY (school timezone/calendar), BPA-NATIVE-OFFLINE-JOURNEYS and BPA-OFFLINE-BOUNDARIES (cached read model).
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0514-001`, `0515-001`, `0516-001`, `BP-TIMETABLE-DRAFT-001`, `BP-TIMETABLE-PUBLISH-001`, `BP-TIMETABLE-VIEW-001`, `BP-TIMETABLE-WITHDRAW-001` (parent `BP-TIMETABLE-001`), `BP-ACADEMIC-CALENDAR-001`, `BP-ACADEMIC-ASSIGNMENT-001`, `BP-GLOBAL-AC-006`; BLUEPRINT.md sections 6-7 (span lines 1516-1522, 2496-2497), 17.3 and 19 (lines 4440-4481); FIRST_SCHOOL_PORTAL_V1 list B (timetable rows "Deferred; attendance sessions do not need a timetable"); owner decisions LB-07 (school policy), LB-04 (timezone/calendar), OWNER-UX-001; ADR-006; `INV-VERIFY-013`.

---

## User Stories

### US-89.1: Project timetables from the approved registration or cohort model
**As a** registrar and timetable officer  
**I want to** each learner's timetable built from their exact registrations under a personal model, or from their cohort under a fixed-cohort model, as the institution's configured policy says  
**So that** institution type never chooses the scheduling model, and a changed allocation policy or section version cannot silently replace registrations

**Priority:** P1  
**Independent test:** Register a learner in two offerings under a personal-timetable policy: the projection shows exactly those offering versions; switch the fixture to a fixed-cohort policy: it shows the cohort schedule; change a section version: the prior timetable is retained and a reviewable version conflict is returned  
**Acceptance scenarios:** see ### US-89.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0514-AC-001`

### US-89.2: Resolve collisions by server policy and reasoned exceptions
**As a** timetable officer and accommodation reviewer  
**I want to** an overlapping class either rejected or recorded as an approved, reasoned exception evaluated by NestJS  
**So that** a client calendar edit or a role title can never grant a clash exception, and a stale exception cannot be published

**Priority:** P1  
**Independent test:** Request an overlapping class with and without a valid exception, then change the offering/accommodation policy after drafting the exception: the first is recorded/rejected correctly, the second is refused as stale with a conflict for the current reviewer  
**Acceptance scenarios:** see ### US-89.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0515-AC-001`

### US-89.3: Reserve rooms, staff and cohorts atomically and supersede changed schedules
**As a** timetable officer  
**I want to** publication to reserve room, staff and cohort resources for school-local intervals (with configured travel/setup margins) in one atomic step, and a venue change to supersede the published version  
**So that** concurrent publishers cannot double-book, notifications reference the new immutable version, and utilization is never labelled complete when sources are stale

**Priority:** P1  
**Independent test:** Publish two timetables that need the same room and staff at overlapping school-local times: exactly one commits, the other receives a conflict naming the resource; correct the venue: a new immutable version supersedes with per-recipient delivery states  
**Acceptance scenarios:** see ### US-89.3 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0516-AC-001`

### US-89.4: Create and validate one school-local draft version
**As a** timetable officer  
**I want to** teacher, class, subject, room, resource, timezone and stale-base collisions to be visible in a draft without touching what learners see  
**So that** the published projection is unchanged while I edit, and publication needs a deliberate validated step

**Priority:** P1  
**Independent test:** Submit overlapping terms, an impossible local time, a cross-school room and a concurrent edit to a draft: the draft lists each error, the published version is unchanged, and publication is refused until validation passes  
**Acceptance scenarios:** see ### US-89.4 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-TIMETABLE-DRAFT-AC-001`, `BP-BLUEPRINT-0173-R02-AC-001`, `BP-BLUEPRINT-0513-R01-AC-001`

### US-89.5: Publish exactly one validated version
**As a** authorized publisher  
**I want to** publish one validated version with provenance, with concurrent edits, removed assignments, wrong periods and lost responses leaving exactly one current published version  
**So that** learners and staff never see a half-published or doubly published schedule

**Priority:** P1  
**Independent test:** Race a publish against an edit and lose the response: exactly one current published version with provenance exists; replay returns it; a removed teacher assignment blocks publication with the reason  
**Acceptance scenarios:** see ### US-89.5 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-TIMETABLE-PUBLISH-AC-001`, `BP-BLUEPRINT-0173-R03-AC-001`, `BP-BLUEPRINT-0513-R02-AC-001`

### US-89.6: View the currently authorized projection with its freshness
**As a** learner, teacher or parent  
**I want to** my timetable with its published version and freshness, empty/stale/offline/revoked/daylight-saving cases labelled, and nothing I am not authorized to see  
**So that** a cached timetable never pretends to be live, expires within its custody boundary, and is locked or purged when my scope is lost

**Priority:** P1  
**Independent test:** Open the timetable offline and then revoke my assignment: the cached view shows its observation time, locks or purges on the next authenticated observation of the revocation (no instant-revocation claim), and a cursor gap triggers a scoped full resync  
**Acceptance scenarios:** see ### US-89.6 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-TIMETABLE-VIEW-AC-001`, `BP-BLUEPRINT-0322-R01-AC-001`, `BP-BLUEPRINT-0513-R03-AC-001`

### US-89.7: Withdraw or supersede a published timetable with effective time and notice
**As a** authorized publisher  
**I want to** withdraw a publication while keeping its draft, with an effective time and notice, and cached or offline views becoming explicitly stale or unavailable  
**So that** no draft is ever presented as current and the view returns only the currently authorized published or superseding version

**Priority:** P2  
**Independent test:** Withdraw a publication while keeping its draft: view returns only the superseding version (or none); cached copies show as stale/unavailable per policy; the four operations keep independent authority  
**Acceptance scenarios:** see ### US-89.7 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-TIMETABLE-WITHDRAW-AC-001`, `BP-BLUEPRINT-0173-R04-AC-001`, `BP-BLUEPRINT-0513-R04-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0514-001`): The timetable projection model MUST be selected by the institution's configured, versioned allocation policy (`personal_registration` or `fixed_cohort`), never by institution taxonomy; under `personal_registration` a learner's timetable MUST be built from their exact current registrations and the exact published offering/section versions.
- **FR-002** (`BP-BLUEPRINT-0514-001`): A change to the allocation policy or to a section version MUST NOT silently replace a registration or a learner's timetable; the prior timetable MUST be retained and a reviewable version conflict returned to the authorized reviewer.
- **FR-003** (`BP-BLUEPRINT-0515-001`): NestJS MUST evaluate collisions against the exact published offering versions and the configured collision/accommodation rule; an unauthorized overlap MUST be rejected and an approved overlap MUST be recorded as a reasoned exception (reviewer, reason, offering versions, expiry).
- **FR-004** (`BP-BLUEPRINT-0515-001`): If the offering or accommodation policy changes after an exception was drafted, publication of that exception MUST be refused as stale and exposed as a conflict to the currently authorized reviewer; a client calendar edit or role title MUST NOT grant an exception and the current schedule MUST be preserved.
- **FR-005** (`BP-BLUEPRINT-0516-001`): Publication MUST reserve rooms, staff and cohorts for authoritative school-local intervals including any configured travel/setup margins in one atomic commit; concurrent publishers MUST NOT commit overlapping reservations, enforced by a database constraint and not by application checks alone.
- **FR-006** (`BP-BLUEPRINT-0516-001`): A changed resource or calendar version MUST return an explicit conflict and preserve the previous publication; a venue correction MUST publish a new immutable version that supersedes the old one, retains prior versions and gives each recipient an independent delivery state (a notification is not publication proof).
- **FR-007** (`BP-BLUEPRINT-0516-001`): Utilization reporting MUST state scope, interval, source versions and completeness; a report with omitted or stale source versions MUST NOT be labelled complete.
- **FR-008** (`BP-TIMETABLE-DRAFT-001`): A timetable draft MUST be a separate, mutable-until-validated version bound to a school (leaf), academic period and school timezone; validation MUST detect teacher, class/cohort, subject, room, resource, overlapping-term, impossible local time, cross-school reference, timezone and stale-base collisions and MUST report each without changing the published projection.
- **FR-009** (`BP-TIMETABLE-DRAFT-001`): Creating or editing a draft MUST NOT overwrite or alter the currently published version; draft errors MUST be visible to the editor; publication MUST require a deliberate, validated step (`BP-BLUEPRINT-0173-R02-AC-001`).
- **FR-010** (`BP-TIMETABLE-DRAFT-001`): Draft is one of four independent operations (draft, publish, view, withdraw/supersede) with separate catalogue ids, actors and effects; withdrawing a publication MUST keep its draft (`BP-BLUEPRINT-0513-R01-AC-001`).
- **FR-011** (`BP-TIMETABLE-PUBLISH-001`): Publish MUST promote exactly one validated draft version to current published with provenance (draft version id, validator, publisher, time, source versions); a concurrent edit, removed assignment, wrong period or lost response MUST leave exactly one current published version, and replay MUST return it.
- **FR-012** (`BP-TIMETABLE-PUBLISH-001`): Overlapping terms, impossible local times, cross-school rooms and concurrent collisions MUST preserve the published version and require deliberate validated publication (`BP-BLUEPRINT-0173-R03-AC-001`); the publish operation MUST be independent of draft, view and withdraw (`BP-BLUEPRINT-0513-R02-AC-001`).
- **FR-013** (`BP-TIMETABLE-VIEW-001`): View MUST return the projection for the one currently authorized published (or superseding) version with its version id, school timezone, observation time and freshness; empty, stale, offline, revoked, local-time/daylight-saving and cross-school cases MUST be labelled and MUST reveal no unauthorized schedule.
- **FR-014** (`BP-TIMETABLE-VIEW-001`): A cached timetable MUST display its observation time and stay within an independently accepted custody/expiry boundary; authenticated observation of assignment revocation, or expiry of that boundary, MUST lock or purge it per the approved behaviour; an offline client MUST NOT be claimed to learn remote revocation instantly; a cursor gap MUST trigger a scoped full resync (`BP-BLUEPRINT-0322-R01-AC-001`).
- **FR-015** (`BP-TIMETABLE-VIEW-001`): View is independent of draft, publish and withdraw and MUST return only the currently authorized published/superseding version (`BP-BLUEPRINT-0513-R03-AC-001`); a draft MUST never be returned as current to a learner or teacher.
- **FR-016** (`BP-TIMETABLE-WITHDRAW-001`): Withdraw or supersede MUST take effect at an explicit effective time with notice, produce an immutable withdrawal fact and keep the draft; cached or offline views MUST become explicitly stale or unavailable according to policy and MUST NEVER present a draft as current.
- **FR-017** (`BP-TIMETABLE-WITHDRAW-001`): Collisions, impossible times and cross-school references MUST NOT be able to bypass the validated-publication requirement through withdraw/supersede (`BP-BLUEPRINT-0173-R04-AC-001`); the four operation mappings MUST remain independent after a withdrawal (`BP-BLUEPRINT-0513-R04-AC-001`).
- **FR-018** (all seven rows; `BP-GLOBAL-AC-013`): Register applicability is not uniform and MUST be honoured per row: the four `BP-TIMETABLE-*` rows have `BP_GLOBAL_AC_005` (offline/degraded states) `PENDING` and every other global cell `APPLIES`; `BP-BLUEPRINT-0514/0515/0516-001` have `BP_GLOBAL_AC_001` to `012` `PENDING` and `013` `APPLIES`. A `PENDING` cell blocks activation of its row; the implementation MUST nevertheless satisfy AC-001 to AC-012 (in particular AC-004 one logical `intent_id` per publish/withdraw, AC-006 school-timezone semantics, AC-008 WCAG 2.2 AA with 48dp native targets, AC-011 signals with owner and runbook, AC-012 mutation proof) so that the LB-06 review can mark them `APPLIES` without rework.
- **FR-019** (`BP-TIMETABLE-PUBLISH-001`, `BP-TIMETABLE-WITHDRAW-001`): Publish, withdraw and exception recording MUST be rate-limited per verified principal through the shared `PostgresThrottlerStorage`, with one counter covering every tenant that principal acts in, so the limit is at least as strict as a separate counter per principal and tenant (delegated decision 2026-12-11, not owner-signed) (`medium` tier as the provisional default, calibrated by LB-34), and a single draft MUST be bounded (proposed maximum 2,000 slots per version and 500 slots per entries request, recorded as policy) so that validation and publication cannot exhaust a serverless invocation.
- **FR-020** (`BP-BLUEPRINT-0514-001`; forward-only course enrolment, owner decision 2026-12-22: "Section registrations: no mapping. New registrations use course offerings; existing ones stay readable as they are. Build course enrolments forward-only."): the registration input of the `personal_registration` projection is defined as follows.
  1. **Start.** Every new reserved seat on a course offering, from the registration commit, the validated submit or an add, swap or correct transition, MUST create exactly one course enrolment (`tertiary_course_enrolments`) in the same transaction. A replayed intent MUST create none, and a refused or rolled-back registration MUST create none. No authority is added: whoever may reserve the seat is whoever may register today.
  2. **End.** A course enrolment is append-only: a direct update, delete or truncate MUST be refused, the backend role MUST hold no privilege on either table but `SELECT` and `INSERT`, and a record leaves only by cascade with its tenant, learner or seat. An applied drop, swap, correct or withdraw transition ends the learner's enrolment in force for the released offering by inserting one end fact (`tertiary_course_enrolment_ends`: transition, actor, `dropped` or `withdrawn`, time) in the same transaction. Releasing a seat that has no enrolment writes nothing and does not fail. A seat that is not reserved when it is inserted MUST start no enrolment, and an `add` transition MUST end none. An end fact MUST NOT leave while its enrolment, learner and tenant remain: a delete of the transition that ended an enrolment is therefore refused, so an ended enrolment never returns to force. No other row delete that was possible before this requirement is refused. A `TRUNCATE ... CASCADE` of the seat or transition table reaches these records and is refused.
  3. **Read.** The projection takes the learner's exact registrations as before (section registrations, unchanged) plus the offerings of the enrolments in force (no end fact) for that tenant, leaf school and learner. An offering registration contributes `course_offerings.id`, which a timetable slot names in `offering_version_id`. It contributes no section-change timestamp: a course offering row changes with every seat count and is not a version signal. The `fixed_cohort` model is unchanged.
  4. **Forward-only.** Nothing existing is mapped, copied, moved or rewritten. A seat reserved before this requirement has no course enrolment and is not shown on a personal timetable; section registrations stay readable through their current readers.
  5. **Isolation and access.** Every read names tenant and leaf school. Both tables have row level security, grant the client roles nothing and are written only inside the backend's database transaction. The database MUST refuse an enrolment that names an offering or learner of another tenant, and an end fact that names a transition of another school or learner than its enrolment's. Where the enrolment tables are not applied, the personal projection MUST refuse, naming migration `20261223016000_tertiary_course_enrolments.sql` (INV-CONTRACT-008).
- **FR-021** (`BP-TIMETABLE-VIEW-001`): While the exported fields and export custody are not approved, the portal MUST refuse a timetable PDF export as not available, MUST send no request and MUST NOT produce a document. *Verified by:* `apps/portal/src/tests/bindings-1/` for the export function; the screen wording is not yet met.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0514-001`, `BP-BLUEPRINT-0516-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0515-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-TIMETABLE-DRAFT-001`, `BP-TIMETABLE-PUBLISH-001`, `BP-TIMETABLE-VIEW-001`, `BP-TIMETABLE-WITHDRAW-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |

---
- **FR-021** (J086; CTO answer 2026-12-30, **PROVISIONAL**, owner confirms before main): the offering-to-section mapping names which class section a course offering of a school is taught in.
  1. **Record.** One row per school, offering and class section in `tertiary_offering_section_mappings`: tenant, leaf school, offering (`course_offerings.id`), class section (`class_sections.id`), who created it and when, and who ended it and when. All columns are typed; row level security gives the client roles nothing. At most one mapping in force exists per tenant, offering and class section.
  2. **Write.** Create and end each carry an `intent_id`. A repeated create with the same intent and pair MUST answer the stored mapping and write nothing; the same intent with another pair, or a new intent for a pair already in force, MUST answer 409. A mapping is corrected by ending it, never by changing or deleting it; ending an ended mapping MUST answer it unchanged. Each new mapping and each end is audited in the same transaction.
  3. **Scope.** The offering MUST be an active, published offering of that tenant and school, and the class section an active section of that tenant whose class or programme belongs to that school. Anything else answers the generic not-found.
  4. **Who.** Every route (list, the two picker lists, create, end) is admitted only by a stored named grant of `academic.timetable.manage` (second factor required) at that school. A role label, any other grant and a support session are refused. Lists are keyset paged at 100 rows at most.
  5. **What it does not do.** The mapping changes no registration and grants nothing by itself. Nothing existing is mapped or backfilled. FR-022 says how the personal timetable reads it.
  6. **The offering's course and school** (CTO ruling 2026-12-31, superseding the refusal of the same date; **PROVISIONAL**). A new offering names a published, not retired, university course (`university_courses`, feature 88 FR-025). The server derives the school from that course's department; the school a request names only narrows, and a course of another school is refused. An offering stored without that reference stays readable, takes no mapping and is never published until a holder picks its course by drafting it. Nothing is backfilled or matched by a code or a name.
  7. **Two people.** `POST /university/course-offerings` stores a draft (`course_offering_drafts`), never an offering, and needs a stored `tertiary.course_offering.draft` grant at the school. Publishing is a separate act of a person who neither wrote nor changed the draft and holds `tertiary.course_offering.publish`; it carries the revision reviewed (409 if changed). Both capabilities need a second factor (**PROVISIONAL** for drafting). A role label admits neither.
  8. **Confirmation.** A mapping is pending until a person other than its creator, holding `tertiary.course_offering.publish`, confirms it. Only a confirmed, not ended mapping is in force, for the timetable and for the offerings picker. Only a published offering is mapped.
  9. **Each act.** Draft, publish, map, confirm and end read the live grant and second factor again behind the lock, in the writing transaction, and store their request id with person, school, act and content there. The same id with other content answers 409. A refusal writes nothing and says so.

- **FR-022** (J086 reader; CTO ruling 2026-12-31, **PROVISIONAL**, owner confirms before main): the personal timetable reads the mapping, and the version routes admit stored holders.
  1. **What a learner sees.** Under `personal_registration` a slot is shown for an offering registration only when the slot names that offering (`offering_version_id`), the offering has a mapping in force at the school and the slot's class section is one of those mapped. An offering with no mapping in force shows none of its tagged slots, and the response says "No section is mapped yet." (CTO default 4, **PROVISIONAL**). A slot that names no offering is never shown, whatever class section it is in: a class section carries every subject's slots. Section registrations and `fixed_cohort` are unchanged.
  2. **Making such a slot.** `GET /timetables/options/offerings?class_section_id=` answers the active offerings mapped in force to that class section at the drafter's school (100 at most, id and label only), so the draft editor picks the offering from a list and sends it on the slot.
  3. **Who.** Each versioned-timetable route is admitted by a stored grant of its own existing capability (`timetable.draft`, `timetable.publish`, `timetable.view`, `timetable.withdraw`, `timetable.exception.record`, `timetable.policy.configure`, `timetable.utilization.read`) at the school; the offerings picker and the class, subject and teacher pickers also admit `timetable.draft`. A role label admits no version route. A grant of one capability admits no other (FR-010, FR-017). Another school, a missing second factor where the capability requires one, and a support session are refused.
  4. **Named grant.** `academic.timetable.manage` (new; second factor; labelled; held by nobody until granted; the holder's own school only) covers the offering-to-section mapping, the one timetable write no existing id covers. The ruling asked for it on "the mapping and every write"; the other writes keep their own existing ids because the same ruling reuses an existing id first and FR-010 and FR-017 keep draft, publish and withdraw apart. The older unversioned `/timetables` and `/timetables/entries` routes keep their role lists and are not changed.

  Acceptance criteria (FR-022):
  - **FR-022-AC1**: a learner registered for offering A in a mapped class section sees A's slots in that section only: not another offering's slot, not an untagged subject slot, and not an A-tagged slot in a section A is not mapped to.
  - **FR-022-AC2**: through the real guard chain, a grant-only holder of each capability is admitted to its route and refused without the grant, for a sibling school and in a support session.
  - **FR-022-AC3**: the mapping routes admit `academic.timetable.manage` and refuse every other grant.
  - **FR-022-AC4**: the offerings picker answers only offerings mapped in force to the chosen class section of the drafter's school.
  - **FR-022-AC5**: the draft slot form offers those offerings and sends the chosen one. **PROVISIONAL**: no menu entry opens the authoring tab while the release profile leaves it off, because the page would only say it is not available; the entry, for a `timetable.draft` holder only, ships with the release of the tab.

---

## Assumptions

- The timetable rows are in FIRST_SCHOOL_PORTAL_V1 list B and are recommended "Deferred": the first school marks attendance by configured sessions and needs no timetable. They stay disabled and absent from the controlled release unless the owner enables them; 0514/0515/0516 are `FULL_SCOPE_PROPOSAL_UNAPPROVED` and tertiary-oriented.
- Scheduling policy values (allocation model, collision/accommodation rule, travel/setup margins, publication notice, view custody/expiry) are versioned institution/school policy supplied through LB-07-style configuration; none is invented here. Examples in the Blueprint are non-normative.
- All timetable intervals are school-local: an IANA timezone and the school calendar are attributes of the leaf school (BPA-LOCALE-POLICY, LB-04); conversion to UTC happens per concrete date, never as a stored fixed offset.
- Learner registrations and published offering/section versions come from BPB-TERTIARY-REGISTRATION and BPA-ACADEMIC-PUBLICATION; this feature consumes them and does not author them.
- Native phones are the primary daily surface for viewing; the portal is the authoring and administration surface; the cached read model on native is bounded and labelled (CLAUDE.md rule 6).

## Edge Cases

- Learner registered for two offerings that overlap in time: under personal registration the projection shows both flagged as a clash unless a recorded exception exists; the projection never silently drops one.
- Daylight-saving transition inside the timetable period (where the school observes it): local 02:30 may not exist or may repeat; intervals are computed per concrete date; a slot in a nonexistent local time is a validation error; a repeated local hour resolves by the declared rule.
- A term overlaps the next term by one day: validation reports overlapping terms; neither version is published until fixed.
- Room belongs to another leaf school or tenant: refused as cross-school; the response does not reveal that the room exists.
- Teacher assignment removed between validation and publication: publication re-validates at commit and refuses with the removed assignment named.
- Two publishers publish different drafts for the same school and period: one commits, the other receives a conflict; exactly one current published version remains.
- Publish response lost: client retries with the same `intent_id`; the original publication is returned, no second version.
- Notification delivery fails for one recipient: publication stays committed; that recipient's delivery state shows failed with retry; nothing is claimed delivered.
- Learner transfers to another leaf school mid-term: the old school's timetable becomes unauthorized for them at the effective time; the new school's version applies; cached copies lock on the next authenticated observation.
- Cached view older than its custody boundary while offline: view shows "expired - reconnect to refresh" and does not display the schedule.
- Empty timetable (no published version): view says no timetable is published, not an empty week.
- Withdrawn publication with no superseding version: view returns none; draft remains for the editor only.

## Success Criteria

- **SC-001**: For each of the 15 acceptance criteria D2-D5 anchors pass; every PRODUCT_SPEC acceptance case is a named scenario and a map row.
- **SC-002**: Under 500 randomized concurrent publish runs over overlapping resources, the database exclusion constraint admits no overlapping reservation and exactly one current published version per (school, period) exists after each run.
- **SC-003**: No query path returns a draft or withdrawn version to a learner or teacher (verified by the view-authorization suite and a static check that view reads only `state = published` joined to the current pointer).
- **SC-004**: Authoritative interval tests cover at least one forward and one backward daylight-saving transition and a school without daylight saving; results are identical across instances with different system timezones.
- **SC-005**: A cached timetable on the Flutter test harness always shows observation time and, after boundary expiry or observed revocation, shows no schedule.

---

## Data Ownership & Isolation

Every timetable draft, version, entry, reservation, exception and delivery state belongs to one tenant and one leaf school (ADR-006). The backend predicates tenant plus leaf school plus resource on every read and write (Prisma bypasses RLS), and decides authority by the catalogued operation's capability and the actor's relationship (assignment, registration, guardianship), never by a role label (CLAUDE.md rules 8 and 10).

| Rule | Requirement |
|------|-------------|
| **Draft operation** | catalogued `draft` capability for the leaf school (timetable officer); can read/write only drafts of that school. |
| **Publish operation** | separate `publish` capability, not implied by draft; conflict-of-interest and separation-of-duty rules per policy (the editor may be barred from publishing their own draft if the policy says so). |
| **View operation** | learner sees only their own projection; teacher sees assigned classes; parent/guardian sees linked learners only where guardian features are enabled; staff by capability; every read re-checks current assignment/registration/relationship. |
| **Withdraw/supersede operation** | separate capability and effect; cannot publish. |
| **Cross-school / cross-tenant** | room, teacher, cohort or offering from another school is refused; ids from another tenant answer the generic not-found. |
| **Role labels** | the current role lists (`TIMETABLE_WRITE_ROLES`, `TIMETABLE_STUDENT_READ_ROLES`) are role-label authority and are replaced by capability checks per operation; rank and wildcards never create authority. |
| **Platform operator** | no school-content capability; sees no timetable content. |
| **Denial logging** | denials logged without schedule contents or names. |

## Key Entities

- **TimetableVersion**: immutable-after-validation version of a school's timetable for a period: state (`draft|validated|published|superseded|withdrawn`), school timezone snapshot, policy versions, validation report, provenance, supersedes link, base version.
- **TimetableSlot (version entry)**: offering/section, day, school-local start/end (time + date range), room/resource ids, staff ids, cohort ids, margins applied.
- **Reservation**: a room/staff/cohort claim over a time range for a published version; enforced non-overlapping per resource.
- **ClashException**: reasoned approval of an overlap: reviewer, reason, offering versions, accommodation reference, expiry, state.
- **PublicationPointer**: one current published version per school and period (the thing View reads).
- **LearnerTimetableProjection**: derived read model per learner from registrations or cohort, tagged with published version id and as-of.
- **DeliveryState**: per-recipient notification state (`queued|sent|failed|acknowledged`) independent of publication.
- **WithdrawalFact**: effective time, notice, reason, actor; immutable.
- **CachedTimetable (native)**: bounded local copy with observation time, custody boundary and lock/purge state.

---

## API Requirements

Existing routes are shown with their target change; new names are proposed until LB-09 assigns `catalogue_operation_id`s. DTOs are class-validator DTOs with Swagger decorators; lists are paged at most 100; every mutating call carries `intent_id`, `base_version` and an idempotency key; generated TypeScript/Dart clients are regenerated, never hand-edited.

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `POST` | `/timetables/drafts` and `PUT /timetables/drafts/:id/entries` (proposed; evolves `POST /timetables`, `PUT /timetables/:id/entries`) | Draft capability, leaf-school predicate | Creates/updates a draft version; returns validation report (errors per slot) | 409 stale base; 422 `TIMETABLE.VALIDATION_FAILED` with collision list; idempotent; never touches published |
| `POST` | `/timetables/drafts/:id/validate` (proposed; evolves `check-conflict`, `check-slot-conflicts`) | Draft capability | Runs full validation; returns report | Read-like effect NONE; deterministic |
| `POST` | `/timetables/drafts/:id/publish` (proposed; replaces `POST /timetables/:id/activate`) | Publish capability (separate); re-validates at commit | Body: `intent_id`, `base_version`; atomically reserves resources and moves the pointer; returns published version | 409 `TIMETABLE.RESOURCE_CONFLICT` naming resource; 409 stale; replay returns same version |
| `POST` | `/timetables/versions/:id/exceptions` (proposed) | Accommodation reviewer | Records a reasoned clash exception bound to offering versions | 409 stale policy; 403 unauthorized; expires |
| `GET` | `/timetables/current` (proposed; replaces `GET /timetables/active`, `/entries`, `/student/:id`, `/class/:id/schedule`, `/teacher/:id/schedule`) | View capability + relationship re-check | Returns published version id, school timezone, as-of, projection (paged <= 100 for tenant feeds), freshness flags | Never returns a draft; revoked/foreign -> generic not-found; supports resync cursor with explicit gap signal |
| `POST` | `/timetables/versions/:id/withdraw` (proposed) | Withdraw capability | Body: effective time, notice, reason, `base_version`, `intent_id` | Idempotent; keeps draft; immutable fact |
| `GET` | `/timetables/utilization` (proposed; evolves `GET /timetables/stats`) | Timetable officer | States scope, interval, source versions, completeness flag | Incomplete when sources omitted/stale; never labelled complete otherwise |
| `GET` | `/timetables/versions/:id/deliveries` (proposed) | Publisher | Per-recipient delivery states, paged <= 100 | Notification success is not publication proof |

**Current-state delta (verified in the live repo):** `timetables` has one mutable `is_active` flag with no draft/validated/published/withdrawn states, and `timetable_entries` are edited in place (`PUT /timetables/:id/entries` replaces entries; `POST /timetables/:id/activate` runs a single atomic UPDATE so exactly one timetable per tenant/organization is active); entries store `day_of_week` as text and `start_time`/`end_time` as `@db.Time` (no timezone) coerced on a fixed 1970-01-01 UTC epoch day; the write-path overlap guard (`timetable-conflict-guard.ts`) rejects same-section, same-teacher and same-room time overlaps (plus a per-scope write lock) but covers no other resource kind, no travel/setup margin and no school-local date or timezone handling, and the only database constraint is the exact `(timetable, section, day, period)` unique index, not a time-overlap exclusion; `TimetableStudentService` resolves a student's timetable as their current class section's schedule from the active timetable (fixed-cohort assumption, no registration model); write/read authority is role-label lists in `timetable-policy.roles.ts`; the Flutter cache (`TimetableCache`, `CachedTimetableSlots`) stores rows with `cachedAt` and shows an age banner, and the app wipes cached read models on logout and session events (`wipeOfflineData`), but the timetable cache has no independent custody/expiry boundary, no lock or purge tied to an observed assignment revocation, and no cursor-gap resync (none found in `apps/flutter/lib/features/timetable`).
**Error codes (extend registry):** `TIMETABLE.VALIDATION_FAILED`, `TIMETABLE.RESOURCE_CONFLICT`, `TIMETABLE.POLICY_STALE`, `TIMETABLE.NO_PUBLISHED_VERSION`, `TIMETABLE.CACHE_EXPIRED`, plus `WORKFLOW.*`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), authoring:** a Timetable editor with a week grid (school-local time labels with timezone), a draft/validated/published state header, a **Validation panel** listing every collision with its type (teacher, class/cohort, subject, room, resource, overlapping term, impossible local time, cross-school, stale base) and a jump-to-slot link; **Publish** disabled with a visible reason until validation passes; **Exceptions** drawer for reasoned clash exceptions; **Versions** list (published, superseded, withdrawn) with **Withdraw**/supersede and effective-time picker; **Utilization** report with a completeness banner.
**Native (Flutter, Material 3/Cupertino):** `timetable_screen` shows today/week for the learner or teacher with the published version label; `TimetableOfflineBanner` shows observation time ("Last updated 2 h ago") and, beyond the custody boundary, "Expired - reconnect to refresh" with no schedule; locked state after observed revocation; withdrawn/superseded state "This timetable was replaced" with the new one; loading skeleton, empty ("No timetable published yet"), error, denied.
**States:** empty, loading, error, stale, offline, revoked/denied, conflict (reload), withdrawn, daylight-saving note on affected days.
**Accessibility:** WCAG 2.2 AA; the week grid has a list alternative; day/time announced with timezone; colour never the only clash indicator; touch targets >= 48dp on native (`BP-GLOBAL-AC-008`) and >= 24 CSS px on web; screen-reader labels for each slot ("Mathematics, Room 4, 08:00 to 08:40").

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

`timetable_versions` (new, tenant + leaf-school scoped): `id`, `tenant_id`, `organization_id`, `timetable_key`, `period_id`, `version_no`, `state` (check), `school_timezone text`, `policy_versions jsonb`, `validation_report jsonb`, `base_version`, `supersedes uuid null`, `published_at`, `published_by`, `withdrawn_at`, `intent_id`; unique `(tenant_id, organization_id, timetable_key, version_no)` and `(tenant_id, intent_id)`; RLS enabled.
`timetable_version_slots` (immutable once validated): `version_id`, `slot_id`, `offering_version_id`, `local_day_pattern`/`local_date_range`, `local_start time`, `local_end time`, `room_id`, `staff_ids`, `cohort_ids`, `margin_before_min`, `margin_after_min`; no default clock values.
`timetable_reservations` (new): `tenant_id`, `organization_id`, `resource_kind` (room|staff|cohort|resource), `resource_id`, `during tstzrange` (computed from school-local slot dates and the timezone, margins applied), `version_id`, `released_at timestamptz null`, `released_by_fact_id uuid null`; `EXCLUDE USING gist (tenant_id WITH =, resource_kind WITH =, resource_id WITH =, during WITH &&) WHERE (released_at IS NULL)`, so a withdrawn or superseded version releases its claims by setting `released_at` from the withdrawal/supersede fact in the same transaction (rows are never deleted); requires `btree_gist`; migration reversible.
`timetable_publication_pointer` (one row per school + period): `tenant_id`, `organization_id`, `period_id`, current `version_id null` (null after a withdrawal with no successor), `pointer_version int` for compare-and-set; `UNIQUE (tenant_id, organization_id, period_id)`; updated only by the publish/withdraw transitions. `timetable_version_slots` also carries `tenant_id` and `organization_id` so every slot read is predicated directly (ADR-006 leaf school = `organization_id`).
`timetable_clash_exceptions`, `timetable_deliveries`, `timetable_withdrawals` (immutable facts), with `tenant_id`, `intent_id` unique per tenant.
Existing `timetables`/`timetable_entries` become the legacy projection source during the dual-write window and are contracted afterwards; migrations `YYYYMMDDHHMMSS_*.sql`, expand-only first, RLS on, `tenant_id` on all, reversible.

---

## Security, Privacy & Offline

**Threats:** unauthorized schedule disclosure (cross-school, ex-staff, ex-learner), publishing a draft as current, double-booking by races, clash exceptions granted by client edits or role titles, stale exceptions published, notification mistaken for publication, cached schedule outliving revoked authority, timezone/DST misinterpretation, replay of publish. **Controls:** capability + relationship checks, version pointer, database exclusion constraint, server-side exception evaluation, versioned policy, per-recipient delivery state, custody boundary and lock/purge, per-date interval computation, `intent_id` idempotency.
**PII classes:** learner and staff identities with schedule/location (child data; safety-relevant location pattern), room/venue; logs and audit events carry ids and states only (`timetable.drafted`, `timetable.published`, `timetable.withdrawn`, `timetable.exception_recorded`, `timetable.view_denied`).
**Offline (native, target profiles):** offline-capable portion is **view only** (read the visibly stale projection with its observation time; purge/lock on lost scope; full resync after a cursor gap). Drafting, validation, publishing, exceptions and withdrawal are online-only because they need current authority and shared resources. No arbitrary HTTP is queued. FIRST_SCHOOL_PORTAL_V1 is online-only and does not enable these rows; native is not part of that profile.
**Custody:** the cached projection stores no more than the viewer's authorized slots; expiry boundary and purge-on-revocation follow the independently accepted native custody policy; the app never claims to know remote revocation while offline.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Latency/budgets (proposed; replaced by measured profile evidence under LB-33/LB-34):** `GET /timetables/current` p95 <= 400 ms server time and <= 30 KB compressed per learner-week; `POST .../validate` p95 <= 2 s for 2,000 slots; `POST .../publish` p95 <= 5 s including reservation insert at 2,000 slots; native cold start to cached timetable visible <= 3 s and to refreshed timetable <= 6 s on a 2-3 GB RAM Android phone over 3G; portal editor first render <= 4 s on the school connection.
- **Scale:** school: tens of cohorts x ~40 weekly slots; tertiary: thousands of offerings and learners with personal projections computed incrementally (rebuild on registration change) and cached per learner per published version; paging <= 100 for tenant feeds.
- **Availability / RPO-RTO:** publication is a single atomic transaction; the pointer guarantees one current version; native cached view tolerates outages within its custody boundary; targets per OWNER-OPS-001 as targets only. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** IANA timezone and calendar per school; week start and day names localised; numerals/scripts per locale; right-to-left readiness; no hard-coded period lengths or clock times.
- **Accessibility:** WCAG 2.2 AA; **Retention:** published, superseded and withdrawn versions are academic records retained per LB-08 matrix; drafts follow a shorter configured retention.

---

## Observability & Operations

- **Logs/metrics:** `timetable_publish_total{outcome}`, `timetable_resource_conflict_total{kind}`, `timetable_validation_failure_total{type}`, `timetable_view_denied_total`, `timetable_cache_expired_total` (client-reported, aggregate), `timetable_delivery_state{state}`; no names or schedules in logs.
- **Alerts** (proposed thresholds; owner per OWNER-OPS-001):
  - Publications committed without a pointer update, or any view returning a non-published version: must be zero; any occurrence pages immediately.
  - `timetable_publish_total{outcome="error"}` above 5 percent of publish attempts over 1 hour (minimum 20 attempts): warning.
  - Deliveries in `queued` for more than 30 minutes: warning; more than 2 hours: page.
  - `timetable_cache_expired_total` or gap-resync count above 3 times the trailing 7-day daily median: warning (custody boundary miscalibrated or feed broken).
  - `timetable_view_denied_total` above 3 times the trailing 7-day hourly median for one tenant: warning (possible enumeration).
- **Audit:** written in the same transaction as publish/withdraw/exception; **Runbooks:** publish conflict, wrongly published timetable (withdraw/supersede), DST rehearsal, delivery failure, stale cache complaints.
- **Support tooling:** timetable officer dashboard of versions and deliveries; operator sees control-plane counts only.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Network loss during publish | Client timeout | Shows "Publishing - status unknown"; reload shows state | Same `intent_id` returns the published version; no second version |
| Lost response after commit | Pointer already updated | View shows new version | Replay returns same version and provenance |
| Concurrent publish / concurrent edit | Exclusion constraint or base-version mismatch | Conflict naming the resource or "draft changed" | No partial reservation (single transaction); loser re-validates |
| Revoked access mid-flow (staff removed, learner transferred) | Authority re-check on every read/commit | Denied generic; native cache locks on next authenticated observation | No schedule shown; resync after reconnect |
| Offline beyond custody boundary | Client clock vs boundary | Expired message, no schedule | Reconnect, full resync |
| Cursor gap or retention gap on resync | Gap signal from API | Brief "Refreshing" state | Scoped full resync; no partial merge |
| Notification provider outage | Delivery state failed | Publisher sees failed recipients | Retry via lease-fenced job; publication unaffected |
| Wrong timetable published | Officer report / alert | Banner on affected views after supersede | Publish a corrected version or withdraw with notice; history retained |
| DST/timezone data error | Validation of impossible/repeated local time | Validation error on the slot | Fix slot; rehearsal on staging before term |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** the four timetable rows are list B (deferred) in FIRST_SCHOOL_PORTAL_V1: absent from navigation and denied at the server unless the owner enables them; 0514/0515/0516 stay full-scope. Native timetable remains outside the portal-only profile.
- **Migration order:** (1) add version, slot, reservation, pointer, exception, delivery and withdrawal tables and `btree_gist`; (2) backfill version 1 from the active `timetables` row per tenant/organization with times converted to school-local using the school timezone; (3) dual-write; (4) switch View to the pointer; (5) retire in-place edit, `is_active` writes and the role-list authority; (6) contract legacy columns. Reversible until step 5.
- **Data import:** existing timetables keep history as version 1; invalid legacy slots surface as validation errors rather than being silently fixed.
- **Flag / kill-switch:** profile removal and tenant restriction; per-operation absence at the server; no client flag.
- **Rollback:** additive schema; forward recovery by superseding or withdrawing; reservations released only by withdrawal/supersede facts.

---

## Dependencies, Risks & Open Questions

**PROVISIONAL (J079 timetable data, 2026-12-29; the owner confirms).** `GET /reports/timetable-data/{classId}` has no portal use and is not built: no screen offered a timetable PDF built from this path, and the unused caller is removed. A later printable timetable reads the published timetable operations behind a stored grant.

- **Upstream:** academic calendar, assignments and offering versions (BPA-ACADEMIC-*), registrations (BPB-TERTIARY-REGISTRATION), locale policy, native offline custody. **Downstream:** attendance sessions (BPB-TERTIARY-ATTENDANCE-CAPTURE), examinations (BPB-TERTIARY-EXAMINATION), notifications.
- **Risk: gist exclusion constraint cost at scale** - mitigated by per-resource partial indexes and measured calibration. **Risk: personal-timetable projection size** - mitigated by incremental rebuild and per-version caching. **Risk: policy drift** - mitigated by versioned policy and pinning to the published version.
- **OPEN question 1:** allocation model, collision/accommodation rule, margins, notice and custody/expiry values per institution - owner: institution/registrar; decision id LB-07 (school policy method DECIDED; timetable values not supplied because timetable is deferred).
- **OPEN question 2:** whether the first school enables timetables at all - owner: owner; decision id LB-07 / PROFILE-R1 (recommended: deferred).
- **OPEN question 3:** per-version and per-request slot bounds and the performance budgets of FR-019 and Non-Functional Requirements - owner: engineering lead with LB-33/LB-34 calibration; recommended defaults: 2,000 slots per version, 500 slots per entries request, the p95 targets listed; due before D3.

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/timetable`, `backend/src/university`, ten `apps/portal/src` files and seven `apps/flutter/lib` files, plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (`timetable_versions`, reservations with the gist exclusion constraint, `btree_gist`) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-72-1** (DECIDED). Video provider for a later profile, cost owner, and the meeting_url migration date. **Decided value:** No video provider (OWNER-PROVIDER-001); recording off. Existing meeting_url values are labelled unverified legacy and receive no new writes from the release that ships feature 72 D4; migration to provider-neutral session references is scheduled by the timetable owner in that same release.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-PROFILE** (DECIDED). Is any tertiary profile planned (84, 85, 86, 87, 88, 89 Q2) and what defaults bind tertiary lanes? **Decided value:** No tertiary profile and no timetable in release 1 (LB-04, LB-05); every tertiary operation is absent. Defaults for the later profile: exam modes WRITTEN only (87); attendance eligibility with no rule answers PENDING/POLICY_MISSING, never INELIGIBLE, no grace or late conversion (86); attendance appeals accepted with no expiry until a window is set, reviewer differs from decider (86); course attendance is a separate aggregate (O-85-1); period model, grading, moderation, board and qualification rules are institution facts.
- **TERTIARY-INSTITUTION-FACTS** (OWNER-ONLY). Institution-supplied values for tertiary/TVET (77 programme rules and ethics, 84 authorities, 87 grading/board, 88 period model, 89 Q1 timetable values, 90 Q2 grading/GPA, 91 Q1 accreditor, 92 Q1 evidence classes). **Decided value:** Not decidable here: supplied by the institution and accreditor when a tertiary or TVET profile is proposed (queued as OWNER-TVET-001 and OWNER-TRANSCRIPT-001). Until then calculations refuse rather than guess. Stays open, owner-only.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-tertiary-timetable-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | impersonating a timetable officer or viewing as another learner | capability + relationship re-check per request; BFF session (ADR-005); generic not-found for foreign ids |
| Tampering | editing a published version in place or racing publish to double-book | immutable versions, pointer updated by transition only, database exclusion constraint, base-version checks |
| Repudiation | who published or withdrew what and when | immutable publication/withdrawal facts with actor, intent, policy versions in the same transaction as audit |
| Information disclosure | schedules of other schools/learners, drafts shown as current, cached copy after revocation | tenant+school predicates, view reads published pointer only, custody boundary and lock/purge, redacted logs |
| Denial of service | huge draft validation or publish storms | bounded slot counts per request, paged feeds, throttles, lease-fenced notification jobs |
| Elevation of privilege | role title or client edit granting a clash exception or publish rights | server-evaluated exceptions, separate capabilities for the four operations, guards proven by mutation |

**OWASP mapping:** OWASP API Top 10 2023: API1 BOLA (version/slot/learner ids), API3 property authorization (state/pointer not writable), API5 function-level authorization (four independent operations), API4 resource consumption (validation size, feeds), API6 sensitive business flows (publish). ASVS V4 access control, V8 data protection, V11 business logic.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `TimetableService`, `TimetableActivationService` (single-statement activation pattern informs the pointer update), `timetable-conflict-guard`, `timetable-entry-write-lock.helper`, `timetable-slot-guard`, `timetable-time-coerce`, `timetable-organization-scope.helper`, `tenant-timezone.util`, `time-of-day.helper`, `utc-calendar-day`, Flutter `TimetableCache`/`TimetableFeed`/`TimetableOfflineBanner`/`timetable_view_provider`; new logic in `timetable-version-*.helper.ts` so services stay <= 200 lines.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Editor:** week grid with school-local labels and timezone chip; validation panel with error types and jump links; **Publish** disabled with a visible reason; versions list with state chips (Draft, Validated, Published, Superseded, Withdrawn) carrying text.
- **Copy:** "Room 4 is already booked 08:00-08:40 (including 10 minutes setup)." / "This draft is not published; students still see version 7." / "Last updated 2 h ago." / "This timetable expired offline. Connect to refresh." / "This timetable was replaced on 3 Feb."
- **Native:** large-text friendly day list, today highlighted, offline banner with plain-language age, no raw timestamps.
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 24 CSS px on web and >= 48dp on native (`BP-GLOBAL-AC-008`), no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** learner and staff schedules (child data; location patterns are safety-sensitive), room allocations, accommodation-related exceptions (may reveal disability - restricted), delivery states (contact data via the provider lane).
- **Minimisation / lawful basis:** only the slots a viewer needs are returned and cached; processing is for school administration (LB-08 matrix); accommodation reasons are restricted to the reviewer and the affected staff.
- **Retention / deletion:** published, superseded and withdrawn versions retained per the LB-08 retention class; drafts purged after the configured window; cached native copies purged on custody expiry or revocation; rights cases inventory versions, projections, caches and delivery records.
- **Subject access / cross-border:** a learner can obtain their schedule history through the institution; no cross-border transfer is introduced; no legal-compliance claim is made.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Guides:** timetable officer guide (draft, validate, exceptions, publish, withdraw), teacher/learner guide (what the freshness label means), parent guide where enabled; **runbooks:** publish conflict, wrongly published timetable, DST rehearsal, delivery failure.
- **Reference:** policy value catalogue (allocation model, margins, notice, custody) and the DST test fixtures documented beside the tests.
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md section 6-7 (schedules survive invalid edits; view table), section 17.3/19 (tertiary models and the four-operation mapping) are the sources. Reconciled through BP-CAND-0173, BP-CAND-0322, BP-CAND-0513, BP-CAND-0514, BP-CAND-0515, BP-CAND-0516. The four `BP-TIMETABLE-*` rows are `PILOT_TEMPLATE_UNAPPROVED` (list B, parent `BP-TIMETABLE-001`); the three `BP-BLUEPRINT-051x` rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0514-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0514` | `BP-SPAN-0840` | 4450-4454 | NORMATIVE |
| `BP-BLUEPRINT-0515-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0515` | `BP-SPAN-0843` | 4465-4469 | NORMATIVE |
| `BP-BLUEPRINT-0516-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0516` | `BP-SPAN-0845` | 4473-4481 | NORMATIVE |
| `BP-TIMETABLE-DRAFT-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0173` | `BP-SPAN-0288` | 1516-1522 | NORMATIVE |
| `BP-TIMETABLE-DRAFT-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0513` | `BP-SPAN-0838` | 4440-4448 | NORMATIVE |
| `BP-TIMETABLE-PUBLISH-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0173` | `BP-SPAN-0288` | 1516-1522 | NORMATIVE |
| `BP-TIMETABLE-PUBLISH-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0513` | `BP-SPAN-0838` | 4440-4448 | NORMATIVE |
| `BP-TIMETABLE-VIEW-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0322` | `BP-SPAN-0500` | 2496-2497 | NORMATIVE |
| `BP-TIMETABLE-VIEW-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0513` | `BP-SPAN-0838` | 4440-4448 | NORMATIVE |
| `BP-TIMETABLE-WITHDRAW-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0173` | `BP-SPAN-0288` | 1516-1522 | NORMATIVE |
| `BP-TIMETABLE-WITHDRAW-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0513` | `BP-SPAN-0838` | 4440-4448 | NORMATIVE |

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 4450-4454: tertiary offerings produce a learner-specific projection from registrations; school profiles may use fixed cohorts; taxonomy alone does not choose the model | `TimetableStudentService` derives a student's timetable from the current class section only | Resolved: allocation model is versioned policy; registration-based projection added (FR-001/FR-002). Implementation gap, not a spec conflict. |
| BR-02 | 1516-1522: "Publication is distinct from drafting ... draft, validation, publication, supersession and withdrawal" | `timetables.is_active` flag; entries edited in place; `POST /timetables/:id/activate` | Resolved: version states and pointer (FR-008/FR-011); legacy flag contracted. |
| BR-03 | 4465-4469: "a client calendar is not the authority"; exceptions approved and reasoned | No exception model; authority by role-label lists | Resolved: server-evaluated exceptions and capability checks (FR-003/FR-004; isolation table). |
| BR-04 | 4473-4481: atomic conflict detection covers rooms, staff, cohorts and applicable travel/setup time | `timetable-conflict-guard.ts` checks section, teacher and room in application code with a write lock; the only database constraint is the exact-slot unique index | Resolved: exclusion constraint over reservations (FR-005). |
| BR-05 | 2496-2497 (view row): "Read the visibly stale projection ... Purge or lock on lost scope; full resync after gaps" | Flutter shows a `cachedAt` age banner and wipes cached read models on logout/session events, but has no timetable custody boundary, revocation-triggered lock/purge or gap resync | Resolved by FR-014; implementation gap in `apps/flutter/lib/features/timetable`. |
| BR-06 | 4440-4448: "these pairs do not activate them" (draft/publish/view/withdraw mapping) | Release profile defers the four rows (list B) | Consistent: mapping is documentation of independence, not activation. OPEN: whether to enable in the first school; decision id LB-07 / PROFILE-R1. |
| BR-07 | Blueprint 4473-4481 "Utilization reporting states scope, interval, source version and completeness" | `TimetableStatsService.getStats` returns counts (total timetables, active name, total entries) with no completeness semantics | Resolved by FR-007; the stats endpoint evolves into the utilization report. |

---

## Acceptance Criteria (Gherkin)

### US-89.1 — Project timetables from the approved registration or cohort model

#### Scenario: A personal timetable uses the learner's exact registrations (`BP-BLUEPRINT-0514-AC-001`, requirement `BP-BLUEPRINT-0514-001`)
*   **Given** an institution whose allocation policy is `personal_registration`
*   **When** a learner is registered in multiple offerings and the timetable is projected
*   **Then** the projection uses those exact offering versions
*   **And** it does not substitute a fixed cohort because of the institution type

#### Scenario: A fixed-cohort policy produces the cohort schedule, and a changed policy or section version retains the prior timetable (`BP-BLUEPRINT-0514-AC-001`, requirement `BP-BLUEPRINT-0514-001`)
*   **Given** the same learner under a `fixed_cohort` policy, and later a changed allocation policy or section version
*   **When** the projection is recomputed
*   **Then** the authorized learner timetable is produced from its exact registrations or cohort
*   **And** the prior timetable is retained and a reviewable version conflict is returned instead of a silent replacement

---

### US-89.2 — Resolve collisions by server policy and reasoned exceptions

#### Scenario: Overlap with and without a valid exception (`BP-BLUEPRINT-0515-AC-001`, requirement `BP-BLUEPRINT-0515-001`)
*   **Given** a request for a class that overlaps another, once with a valid reasoned exception and once without
*   **When** NestJS evaluates the exact published offering versions and collision rule
*   **Then** the authorized reasoned exception is recorded, or the collision is rejected
*   **And** a client calendar edit or role title grants no exception

#### Scenario: A stale exception cannot be published (`BP-BLUEPRINT-0515-AC-001`, requirement `BP-BLUEPRINT-0515-001`)
*   **Given** an exception drafted before the offering or accommodation policy changed
*   **When** publication of the exception is attempted
*   **Then** it is refused as stale, the current schedule is preserved and a conflict is exposed to the currently authorized reviewer

---

### US-89.3 — Reserve rooms, staff and cohorts atomically and supersede changed schedules

#### Scenario: Simultaneous room and staff reservations never double-book (`BP-BLUEPRINT-0516-AC-001`, requirement `BP-BLUEPRINT-0516-001`)
*   **Given** two publishers needing the same room, staff member and cohort at overlapping school-local intervals including configured margins
*   **When** both publish concurrently
*   **Then** exactly one commits and the other receives `TIMETABLE.RESOURCE_CONFLICT` naming the resource
*   **And** no partial reservation remains

#### Scenario: A venue correction supersedes with a new immutable version and independent delivery states (`BP-BLUEPRINT-0516-AC-001`, requirement `BP-BLUEPRINT-0516-001`)
*   **Given** a published timetable whose venue is corrected
*   **When** the correction is published
*   **Then** a new immutable version supersedes the old and notifications reference the new version
*   **And** prior versions are retained and each recipient has an independent delivery state; notification success alone does not prove publication
*   **And** a changed resource or calendar version returns an explicit conflict and preserves the previous publication

#### Scenario: Utilization with omitted or stale sources is not labelled complete (`BP-BLUEPRINT-0516-AC-001`, requirement `BP-BLUEPRINT-0516-001`)
*   **Given** a utilization report with an omitted or stale source version
*   **When** the report is produced
*   **Then** it states scope, interval and source versions and is not labelled complete

---

### US-89.4 — Create and validate one school-local draft version

#### Scenario: Teacher, class, subject, room, resource, timezone collisions and stale bases stay visible without changing the published projection (`BP-TIMETABLE-DRAFT-AC-001`, requirement `BP-TIMETABLE-DRAFT-001`)
*   **Given** a published timetable and a draft containing teacher, class, subject, room, resource, timezone collisions and a stale base
*   **When** the draft is validated
*   **Then** each collision is listed in the validation report
*   **And** the published projection is unchanged

#### Scenario: Draft errors are exposed and publication stays deliberate (`BP-BLUEPRINT-0173-R02-AC-001`, requirement `BP-TIMETABLE-DRAFT-001`)
*   **Given** a draft with overlapping terms, an impossible local time, a cross-school room and a concurrent schedule collision
*   **When** the editor submits the draft
*   **Then** the published version is preserved and draft errors are exposed
*   **And** publication requires a deliberate validated step

#### Scenario: Draft keeps its mapping independent when a publication is withdrawn (`BP-BLUEPRINT-0513-R01-AC-001`, requirement `BP-TIMETABLE-DRAFT-001`)
*   **Given** a publication withdrawn while its draft is kept
*   **When** the draft operation and the view operation are exercised
*   **Then** view returns only the currently authorized published or superseding version
*   **And** the draft, publish, view and withdraw mappings remain independent (separate ids, actors, effects)

---

### US-89.5 — Publish exactly one validated version

#### Scenario: Concurrent edit, removed assignment, wrong period and lost response leave one current published version (`BP-TIMETABLE-PUBLISH-AC-001`, requirement `BP-TIMETABLE-PUBLISH-001`)
*   **Given** a validated draft, a concurrent edit, a removed teacher assignment and a lost publish response
*   **When** publication is attempted and retried
*   **Then** exactly one current published version with provenance exists
*   **And** the removed assignment blocks publication with the reason; replay returns the same version

#### Scenario: Publish refuses invalid schedules and keeps the published version (`BP-BLUEPRINT-0173-R03-AC-001`, requirement `BP-TIMETABLE-PUBLISH-001`)
*   **Given** a draft with overlapping terms, an impossible local time, a cross-school room and a concurrent collision
*   **When** publish is requested
*   **Then** the published version is preserved, errors are exposed and publication needs deliberate validated action

#### Scenario: Publish authority stays independent of draft, view and withdraw (`BP-BLUEPRINT-0513-R02-AC-001`, requirement `BP-TIMETABLE-PUBLISH-001`)
*   **Given** a publication withdrawn while its draft is kept, an actor holding only publish capability, and actors holding only draft capability or only withdraw capability
*   **When** the publish-only actor publishes a validated version and each of the other actors tries to publish
*   **Then** only the publish-only actor succeeds and the others are denied
*   **And** view returns only the currently authorized published or superseding version, the kept draft is never returned as current, and the four operation mappings remain independent

---

### US-89.6 — View the currently authorized projection with its freshness

#### Scenario: Empty, stale, offline, revoked, DST and cross-school cases are labelled and reveal nothing unauthorized (`BP-TIMETABLE-VIEW-AC-001`, requirement `BP-TIMETABLE-VIEW-001`)
*   **Given** a learner with an empty timetable, a stale cached one, an offline device, a revoked assignment, a daylight-saving date and a cross-school request
*   **When** each view is requested
*   **Then** the response labels version and freshness in every authorized case
*   **And** no unauthorized schedule is revealed in the revoked and cross-school cases

#### Scenario: A cached timetable stays within its custody boundary and locks on observed revocation (`BP-BLUEPRINT-0322-R01-AC-001`, requirement `BP-TIMETABLE-VIEW-001`)
*   **Given** a cached timetable displaying its observation time on a native device
*   **When** the custody boundary expires, or authenticated observation of assignment revocation occurs
*   **Then** the cache locks or purges per the approved behaviour
*   **And** an offline client is not claimed to learn remote revocation instantly

#### Scenario: A cursor gap triggers a scoped full resync (`BP-BLUEPRINT-0322-R01-AC-001`, requirement `BP-TIMETABLE-VIEW-001`)
*   **Given** a pull cursor with a retention gap
*   **When** the client syncs
*   **Then** it performs a scoped full resync with no partial merge

#### Scenario: View returns only the currently authorized published or superseding version (`BP-BLUEPRINT-0513-R03-AC-001`, requirement `BP-TIMETABLE-VIEW-001`)
*   **Given** a withdrawn publication whose draft is kept and a superseding version
*   **When** a learner and a teacher request their timetable
*   **Then** each receives only the currently authorized published or superseding version
*   **And** the four operation mappings remain independent

---

### US-89.7 — Withdraw or supersede a published timetable with effective time and notice

#### Scenario: Cached and offline views become explicitly stale or unavailable and never show a draft as current (`BP-TIMETABLE-WITHDRAW-AC-001`, requirement `BP-TIMETABLE-WITHDRAW-001`)
*   **Given** a publication withdrawn at an effective time with notice, and cached/offline views of it
*   **When** the effective time passes
*   **Then** cached or offline views show stale/unavailable according to policy
*   **And** no draft is ever presented as current

#### Scenario: Withdraw or supersede cannot bypass validated publication (`BP-BLUEPRINT-0173-R04-AC-001`, requirement `BP-TIMETABLE-WITHDRAW-001`)
*   **Given** an attempt to supersede with a draft that has overlapping terms, an impossible local time, a cross-school room or a concurrent collision
*   **When** supersede is requested
*   **Then** the published version is preserved, errors are exposed and a deliberate validated publication is required

#### Scenario: Withdrawing while keeping the draft leaves the four mappings independent (`BP-BLUEPRINT-0513-R04-AC-001`, requirement `BP-TIMETABLE-WITHDRAW-001`)
*   **Given** a withdrawn publication with its draft kept
*   **When** draft, publish, view and withdraw are each exercised
*   **Then** view returns only the currently authorized published or superseding version
*   **And** each operation uses its own catalogue id, authority and effect

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-TERTIARY-TIMETABLE.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-89.1 A personal timetable uses the learner's exact registrations | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0514-001` | `BP-BLUEPRINT-0514-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.2 Overlap with and without a valid exception | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0515-001` | `BP-BLUEPRINT-0515-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.3 Simultaneous room and staff reservations never double-book | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0516-001` | `BP-BLUEPRINT-0516-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.4 Teacher, class, subject, room, resource, timezone collisions and stale bases stay visible without changing the published projection | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-TIMETABLE-DRAFT-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.4 Draft errors are exposed and publication stays deliberate | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0173-R02-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.4 Draft keeps its mapping independent when a publication is withdrawn | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0513-R01-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.5 Concurrent edit, removed assignment, wrong period and lost response leave one current published version | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-TIMETABLE-PUBLISH-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.5 Publish refuses invalid schedules and keeps the published version | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0173-R03-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.5 Publish authority stays independent of draft, view and withdraw | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0513-R02-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.6 Empty, stale, offline, revoked, DST and cross-school cases are labelled and reveal nothing unauthorized | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-TIMETABLE-VIEW-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.6 A cached timetable stays within its custody boundary and locks on observed revocation | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0322-R01-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.6 View returns only the currently authorized published or superseding version | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0513-R03-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.7 Cached and offline views become explicitly stale or unavailable and never show a draft as current | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-TIMETABLE-WITHDRAW-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.7 Withdraw or supersede cannot bypass validated publication | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0173-R04-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.7 Withdrawing while keeping the draft leaves the four mappings independent | `PRODUCT-D1-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0513-R04-AC-001` | `SPEC-CASE requirement-trace` |
| US-89.1 A personal timetable uses the learner's exact registrations | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0514-001` | `BP-BLUEPRINT-0514-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0514-AC-001 projects timetables from exact registrations or cohort policy and returns a version conflict instead of replacing silently` |
| US-89.2 Overlap with and without a valid exception | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0515-001` | `BP-BLUEPRINT-0515-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0515-AC-001 records a reasoned exception or rejects the collision and refuses stale exception publication` |
| US-89.3 Simultaneous room and staff reservations never double-book | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0516-001` | `BP-BLUEPRINT-0516-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0516-AC-001 reserves room staff and cohort atomically and supersedes with an immutable version` |
| US-89.4 Teacher, class, subject, room, resource, timezone collisions and stale bases stay visible without changing the published projection | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-TIMETABLE-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-TIMETABLE-DRAFT-AC-001 keeps draft collisions and stale bases visible without changing the published projection` |
| US-89.4 Draft errors are exposed and publication stays deliberate | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0173-R02-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0173-R02-AC-001 exposes draft errors and requires deliberate validated publication for the draft operation` |
| US-89.4 Draft keeps its mapping independent when a publication is withdrawn | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0513-R01-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0513-R01-AC-001 keeps the draft mapping independent when a publication is withdrawn` |
| US-89.5 Concurrent edit, removed assignment, wrong period and lost response leave one current published version | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-TIMETABLE-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-TIMETABLE-PUBLISH-AC-001 exposes exactly one current published version with provenance after races and lost responses` |
| US-89.5 Publish refuses invalid schedules and keeps the published version | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0173-R03-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0173-R03-AC-001 preserves the published version and requires validated publication on invalid schedules` |
| US-89.5 Publish authority stays independent of draft, view and withdraw | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0513-R02-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0513-R02-AC-001 keeps publish authority independent of draft view and withdraw` |
| US-89.6 Empty, stale, offline, revoked, DST and cross-school cases are labelled and reveal nothing unauthorized | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-TIMETABLE-VIEW-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-TIMETABLE-VIEW-AC-001 labels version and freshness for empty stale offline revoked and DST cases and reveals no unauthorized schedule` |
| US-89.6 A cached timetable stays within its custody boundary and locks on observed revocation | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0322-R01-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0322-R01-AC-001 shows observation time and locks or purges the cached timetable within its custody boundary` |
| US-89.6 View returns only the currently authorized published or superseding version | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0513-R03-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0513-R03-AC-001 returns only the currently authorized published or superseding version` |
| US-89.7 Cached and offline views become explicitly stale or unavailable and never show a draft as current | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-TIMETABLE-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-TIMETABLE-WITHDRAW-AC-001 marks cached and offline views stale or unavailable and never presents a draft as current` |
| US-89.7 Withdraw or supersede cannot bypass validated publication | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0173-R04-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0173-R04-AC-001 prevents withdraw or supersede from bypassing validated publication` |
| US-89.7 Withdrawing while keeping the draft leaves the four mappings independent | `PRODUCT-D2-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0513-R04-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-policy-helper.spec.ts::Graph tertiary-timetable policy helper BP-BLUEPRINT-0513-R04-AC-001 keeps the four operation mappings independent after a withdrawal` |
| US-89.1 A personal timetable uses the learner's exact registrations | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0514-001` | `BP-BLUEPRINT-0514-AC-001` | `JEST-CASE backend/src/timetable/timetable-student.service.spec.ts::TimetableStudentService BP-BLUEPRINT-0514-AC-001 projects timetables from exact registrations or cohort policy and returns a version conflict instead of replacing silently` |
| US-89.2 Overlap with and without a valid exception | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0515-001` | `BP-BLUEPRINT-0515-AC-001` | `JEST-CASE backend/src/timetable/timetable-conflict-guard.spec.ts::timetable conflict guard BP-BLUEPRINT-0515-AC-001 records a reasoned exception or rejects the collision and refuses stale exception publication` |
| US-89.3 Simultaneous room and staff reservations never double-book | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0516-001` | `BP-BLUEPRINT-0516-AC-001` | `JEST-CASE backend/src/timetable/timetable-entry-write-lock.spec.ts::timetable entry write lock BP-BLUEPRINT-0516-AC-001 reserves room staff and cohort atomically and supersedes with an immutable version` |
| US-89.4 Teacher, class, subject, room, resource, timezone collisions and stale bases stay visible without changing the published projection | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-TIMETABLE-DRAFT-AC-001` | `JEST-CASE backend/src/timetable/timetable.service.spec.ts::TimetableService draft BP-TIMETABLE-DRAFT-AC-001 keeps draft collisions and stale bases visible without changing the published projection` |
| US-89.4 Draft errors are exposed and publication stays deliberate | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0173-R02-AC-001` | `JEST-CASE backend/src/timetable/timetable-entries.service.spec.ts::TimetableEntriesService draft validation BP-BLUEPRINT-0173-R02-AC-001 exposes draft errors and requires deliberate validated publication for the draft operation` |
| US-89.4 Draft keeps its mapping independent when a publication is withdrawn | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0513-R01-AC-001` | `JEST-CASE backend/src/timetable/timetable-policy.roles.spec.ts::timetable policy roles draft BP-BLUEPRINT-0513-R01-AC-001 keeps the draft mapping independent when a publication is withdrawn` |
| US-89.5 Concurrent edit, removed assignment, wrong period and lost response leave one current published version | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-TIMETABLE-PUBLISH-AC-001` | `JEST-CASE backend/src/timetable/timetable-activation.service.spec.ts::TimetableActivationService BP-TIMETABLE-PUBLISH-AC-001 exposes exactly one current published version with provenance after races and lost responses` |
| US-89.5 Publish refuses invalid schedules and keeps the published version | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0173-R03-AC-001` | `JEST-CASE backend/src/timetable/timetable-activation.service.spec.ts::TimetableActivationService publish validation BP-BLUEPRINT-0173-R03-AC-001 preserves the published version and requires validated publication on invalid schedules` |
| US-89.5 Publish authority stays independent of draft, view and withdraw | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0513-R02-AC-001` | `JEST-CASE backend/src/timetable/timetable-policy.roles.spec.ts::timetable policy roles publish BP-BLUEPRINT-0513-R02-AC-001 keeps publish authority independent of draft view and withdraw` |
| US-89.6 Empty, stale, offline, revoked, DST and cross-school cases are labelled and reveal nothing unauthorized | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-TIMETABLE-VIEW-AC-001` | `JEST-CASE backend/src/timetable/timetable-student.service.spec.ts::TimetableStudentService view BP-TIMETABLE-VIEW-AC-001 labels version and freshness for empty stale offline revoked and DST cases and reveals no unauthorized schedule` |
| US-89.6 A cached timetable stays within its custody boundary and locks on observed revocation | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0322-R01-AC-001` | `JEST-CASE backend/src/timetable/timetable-pagination.integration.spec.ts::timetable pagination resync BP-BLUEPRINT-0322-R01-AC-001 shows observation time and locks or purges the cached timetable within its custody boundary` |
| US-89.6 View returns only the currently authorized published or superseding version | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0513-R03-AC-001` | `JEST-CASE backend/src/timetable/timetable-policy.roles.spec.ts::timetable policy roles view BP-BLUEPRINT-0513-R03-AC-001 returns only the currently authorized published or superseding version` |
| US-89.7 Cached and offline views become explicitly stale or unavailable and never show a draft as current | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-TIMETABLE-WITHDRAW-AC-001` | `JEST-CASE backend/src/timetable/timetable.service.spec.ts::TimetableService withdraw BP-TIMETABLE-WITHDRAW-AC-001 marks cached and offline views stale or unavailable and never presents a draft as current` |
| US-89.7 Withdraw or supersede cannot bypass validated publication | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0173-R04-AC-001` | `JEST-CASE backend/src/timetable/timetable-entries.service.spec.ts::TimetableEntriesService withdraw guard BP-BLUEPRINT-0173-R04-AC-001 prevents withdraw or supersede from bypassing validated publication` |
| US-89.7 Withdrawing while keeping the draft leaves the four mappings independent | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0513-R04-AC-001` | `JEST-CASE backend/src/timetable/timetable-policy.roles.spec.ts::timetable policy roles withdraw BP-BLUEPRINT-0513-R04-AC-001 keeps the four operation mappings independent after a withdrawal` |
| US-89.1 A personal timetable uses the learner's exact registrations | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0514-001` | `BP-BLUEPRINT-0514-AC-001` | `JEST-CASE backend/src/timetable/timetable-student.controller.spec.ts::TimetableStudentController BP-BLUEPRINT-0514-AC-001 projects timetables from exact registrations or cohort policy and returns a version conflict instead of replacing silently` |
| US-89.2 Overlap with and without a valid exception | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0515-001` | `BP-BLUEPRINT-0515-AC-001` | `JEST-CASE backend/src/timetable/timetable-entries.controller.spec.ts::TimetableEntriesController collisions BP-BLUEPRINT-0515-AC-001 records a reasoned exception or rejects the collision and refuses stale exception publication` |
| US-89.3 Simultaneous room and staff reservations never double-book | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0516-001` | `BP-BLUEPRINT-0516-AC-001` | `JEST-CASE backend/src/timetable/timetable-entries-crud.controller.spec.ts::TimetableEntriesCrudController reservations BP-BLUEPRINT-0516-AC-001 reserves room staff and cohort atomically and supersedes with an immutable version` |
| US-89.4 Teacher, class, subject, room, resource, timezone collisions and stale bases stay visible without changing the published projection | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-TIMETABLE-DRAFT-AC-001` | `JEST-CASE backend/src/timetable/timetable.controller.spec.ts::TimetableController draft BP-TIMETABLE-DRAFT-AC-001 keeps draft collisions and stale bases visible without changing the published projection` |
| US-89.4 Draft errors are exposed and publication stays deliberate | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0173-R02-AC-001` | `JEST-CASE backend/src/timetable/timetable-entry-replacement.controller.spec.ts::TimetableEntryReplacementController BP-BLUEPRINT-0173-R02-AC-001 exposes draft errors and requires deliberate validated publication for the draft operation` |
| US-89.4 Draft keeps its mapping independent when a publication is withdrawn | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0513-R01-AC-001` | `JEST-CASE backend/src/timetable/timetable-options.controller.spec.ts::TimetableOptionsController BP-BLUEPRINT-0513-R01-AC-001 keeps the draft mapping independent when a publication is withdrawn` |
| US-89.5 Concurrent edit, removed assignment, wrong period and lost response leave one current published version | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-TIMETABLE-PUBLISH-AC-001` | `JEST-CASE backend/src/timetable/timetable.controller.spec.ts::TimetableController publish BP-TIMETABLE-PUBLISH-AC-001 exposes exactly one current published version with provenance after races and lost responses` |
| US-89.5 Publish refuses invalid schedules and keeps the published version | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0173-R03-AC-001` | `JEST-CASE backend/src/timetable/timetable.controller.spec.ts::TimetableController publish validation BP-BLUEPRINT-0173-R03-AC-001 preserves the published version and requires validated publication on invalid schedules` |
| US-89.5 Publish authority stays independent of draft, view and withdraw | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0513-R02-AC-001` | `JEST-CASE backend/src/timetable/timetable.controller.spec.ts::TimetableController publish independence BP-BLUEPRINT-0513-R02-AC-001 keeps publish authority independent of draft view and withdraw` |
| US-89.6 Empty, stale, offline, revoked, DST and cross-school cases are labelled and reveal nothing unauthorized | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-TIMETABLE-VIEW-AC-001` | `DART-CASE apps/flutter/test/features/timetable/timetable_freshness_test.dart::timetable freshness BP-TIMETABLE-VIEW-AC-001 labels version and freshness for empty stale offline revoked and DST cases and reveals no unauthorized schedule` |
| US-89.6 A cached timetable stays within its custody boundary and locks on observed revocation | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0322-R01-AC-001` | `DART-CASE apps/flutter/test/features/timetable/timetable_cache_custody_test.dart::timetable cache custody BP-BLUEPRINT-0322-R01-AC-001 shows observation time and locks or purges the cached timetable within its custody boundary` |
| US-89.6 View returns only the currently authorized published or superseding version | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0513-R03-AC-001` | `DART-CASE apps/flutter/test/features/timetable/timetable_view_provider_test.dart::timetable view provider BP-BLUEPRINT-0513-R03-AC-001 returns only the currently authorized published or superseding version` |
| US-89.7 Cached and offline views become explicitly stale or unavailable and never show a draft as current | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-TIMETABLE-WITHDRAW-AC-001` | `DART-CASE apps/flutter/test/features/timetable/timetable_withdrawn_view_test.dart::timetable withdrawn view BP-TIMETABLE-WITHDRAW-AC-001 marks cached and offline views stale or unavailable and never presents a draft as current` |
| US-89.7 Withdraw or supersede cannot bypass validated publication | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0173-R04-AC-001` | `JEST-CASE backend/src/timetable/timetable.controller.spec.ts::TimetableController supersede validation BP-BLUEPRINT-0173-R04-AC-001 prevents withdraw or supersede from bypassing validated publication` |
| US-89.7 Withdrawing while keeping the draft leaves the four mappings independent | `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0513-R04-AC-001` | `JEST-CASE backend/src/timetable/timetable-student.controller.spec.ts::TimetableStudentController withdraw independence BP-BLUEPRINT-0513-R04-AC-001 keeps the four operation mappings independent after a withdrawal` |
| US-89.1 A personal timetable uses the learner's exact registrations | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0514-001` | `BP-BLUEPRINT-0514-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0514-AC-001 projects timetables from exact registrations or cohort policy and returns a version conflict instead of replacing silently` |
| US-89.2 Overlap with and without a valid exception | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0515-001` | `BP-BLUEPRINT-0515-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0515-AC-001 records a reasoned exception or rejects the collision and refuses stale exception publication` |
| US-89.3 Simultaneous room and staff reservations never double-book | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-BLUEPRINT-0516-001` | `BP-BLUEPRINT-0516-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0516-AC-001 reserves room staff and cohort atomically and supersedes with an immutable version` |
| US-89.4 Teacher, class, subject, room, resource, timezone collisions and stale bases stay visible without changing the published projection | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-TIMETABLE-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-DRAFT-AC-001 keeps draft collisions and stale bases visible without changing the published projection` |
| US-89.4 Draft errors are exposed and publication stays deliberate | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0173-R02-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0173-R02-AC-001 exposes draft errors and requires deliberate validated publication for the draft operation` |
| US-89.4 Draft keeps its mapping independent when a publication is withdrawn | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0513-R01-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R01-AC-001 keeps the draft mapping independent when a publication is withdrawn` |
| US-89.5 Concurrent edit, removed assignment, wrong period and lost response leave one current published version | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-TIMETABLE-PUBLISH-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-PUBLISH-AC-001 exposes exactly one current published version with provenance after races and lost responses` |
| US-89.5 Publish refuses invalid schedules and keeps the published version | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0173-R03-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0173-R03-AC-001 preserves the published version and requires validated publication on invalid schedules` |
| US-89.5 Publish authority stays independent of draft, view and withdraw | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0513-R02-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R02-AC-001 keeps publish authority independent of draft view and withdraw` |
| US-89.6 Empty, stale, offline, revoked, DST and cross-school cases are labelled and reveal nothing unauthorized | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-TIMETABLE-VIEW-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-VIEW-AC-001 labels version and freshness for empty stale offline revoked and DST cases and reveals no unauthorized schedule` |
| US-89.6 A cached timetable stays within its custody boundary and locks on observed revocation | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0322-R01-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0322-R01-AC-001 shows observation time and locks or purges the cached timetable within its custody boundary` |
| US-89.6 View returns only the currently authorized published or superseding version | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0513-R03-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R03-AC-001 returns only the currently authorized published or superseding version` |
| US-89.7 Cached and offline views become explicitly stale or unavailable and never show a draft as current | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-TIMETABLE-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-WITHDRAW-AC-001 marks cached and offline views stale or unavailable and never presents a draft as current` |
| US-89.7 Withdraw or supersede cannot bypass validated publication | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0173-R04-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0173-R04-AC-001 prevents withdraw or supersede from bypassing validated publication` |
| US-89.7 Withdrawing while keeping the draft leaves the four mappings independent | `PRODUCT-D5-BPB-TERTIARY-TIMETABLE` | `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0513-R04-AC-001` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R04-AC-001 keeps the four operation mappings independent after a withdrawal` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 89 from @features/feature-89-tertiary-timetable.md on branch `feature/89-tertiary-timetable` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-TERTIARY-TIMETABLE in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-TERTIARY-TIMETABLE.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature** (existing reference homes only; there is no `features/reference/` directory and the series does not create one, cross-spec convention in `features/README.md`): `backend/openapi.json` and the generated TypeScript/Dart projections (regenerated through the pinned scripts, never hand-edited) (draft/validate/publish/exception/current/withdraw/utilization routes and error codes), `docs/database-schema.md` (versions, slots, reservations, pointer, exceptions, deliveries, withdrawals, `btree_gist`), the behaviour rules kept in this file (version pointer, school-local intervals, cache custody rules).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TERTIARY-TIMETABLE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TERTIARY-TIMETABLE`: `backend/src/timetable/tertiary-timetable.controller.ts`, `backend/src/timetable/tertiary-timetable.helper.ts`, `backend/src/timetable/dto/tertiary-timetable.dto.ts`
- `PRODUCT-D4-BPB-TERTIARY-TIMETABLE`: `apps/flutter/lib/features/timetable/timetable_freshness.dart`, `apps/flutter/lib/features/timetable/timetable_cache_custody.dart`, `apps/flutter/lib/features/timetable/timetable_view_provider.dart`, `apps/flutter/lib/features/timetable/timetable_withdrawn_view.dart`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-TERTIARY-TIMETABLE.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`, RLS enabled, `tenant_id` on tenant-scoped tables); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated (API, data model, behaviour) in the same PR
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] concurrent-publish randomized suite and a forward/backward daylight-saving suite pass on a real PostgreSQL in the canonical battery
- [ ] role-label timetable authority lists removed; capability checks proven by wrong-actor negative tests for each of the four operations
- [ ] Flutter cache custody boundary, lock/purge on observed revocation and gap resync verified in `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`

---

## Out of Scope

- Learner registration, add/drop and section capacity: BPB-TERTIARY-REGISTRATION and [feature-96](feature-96-workflow-identity-enrolment.md) (membership); academic calendar, offering publication and staff assignment authoring: BPA-ACADEMIC-STRUCTURE, BPA-ACADEMIC-PUBLICATION.
- Attendance capture and decisions that use timetable slots: BPB-TERTIARY-ATTENDANCE-CAPTURE, BPB-TERTIARY-ATTENDANCE-DECISIONS, BPA-... attendance rows in the school profile.
- Examination timetabling and venues/invigilation: BPB-TERTIARY-EXAMINATION (the existing `university-exam-venues` module is not changed here).
- Push/SMS/e-mail provider delivery and preference management: BPA-COMMUNICATION-MODERATION, BPB-PROVIDER-MONEY-MESSAGES-IDENTITY; this feature owns only delivery state per recipient.
- Generic offline sync engine and durable jobs: [feature-95](feature-95-workflow-files-offline-jobs.md), BPA-OFFLINE-BOUNDARIES, BPB-API-SYNC; transition mechanics: [feature-94](feature-94-workflow-contract.md).
- Any default period length, clock time, margin, notice period or custody boundary value (all per-institution versioned policy).

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1: `BP-TIMETABLE-DRAFT-001`, `BP-TIMETABLE-PUBLISH-001`, `BP-TIMETABLE-WITHDRAW-001`, `BP-TIMETABLE-VIEW-001` are list B (deferred; disabled unless the owner enables them); `BP-BLUEPRINT-0514/0515/0516-001` are full-scope tertiary rows and disabled. Navigation and deep links are absent/denied at the server.
- Waiting on owner decisions: whether to enable timetable for the first school (LB-07 / PROFILE-R1), school timezone/calendar (LB-04), allocation and collision policy values, native custody policy (OWNER-UX-001 successor), ADR-007 acceptance for signed enablement.
- Post-launch / full-scope: tertiary registration-based personal timetables, native cached view, utilization reporting, exceptions.

**Activation blockers from the register (generated).** 7 of the 7 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite the 7 requirement ids; scenarios cite all 15 acceptance ids; BLUEPRINT.md spans (1516-1522, 2496-2497, 4440-4481) and candidates BP-CAND-0173/0322/0513/0514/0515/0516 are listed with classes.
- Current-state claims (single `is_active` flag, in-place edits, fixed-cohort student projection, role-label authority, Time columns without timezone, Flutter age banner and logout wipe only) were read from `schema.prisma`, `timetable-*.ts`, `timetable-policy.roles.ts` and `apps/flutter/lib/features/timetable` on 2026-10-09.
- Scope claims (list B deferral; online-only portal; native outside the profile) come from FIRST_SCHOOL_PORTAL_V1 and OWNER_DECISIONS_2026-10-07.md.

**Evidence that would prove the specification wrong (falsifiers):**

- A real institution schedules by rules the model cannot express (rotating cycles, multi-campus travel, blocks across terms) - the slot/interval model would be incomplete.
- The gist exclusion constraint or per-learner projection rebuild cannot meet the measured budgets at the target scale.
- Learners misread a stale cached timetable as current in testing, or the custody boundary makes the app unusable on real connectivity.
- Independent review finds a way for a draft or withdrawn version to be returned as current, or a double-booked reservation to commit.

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0514-001` | `BP-BLUEPRINT-0514-AC-001` | `DECISION::BP-BLUEPRINT-0514-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0514-AC-001 projects timetables from exact registrations or cohort policy and returns a version conflict instead of replacing silently` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-BLUEPRINT-0515-001` | `BP-BLUEPRINT-0515-AC-001` | `DECISION::BP-BLUEPRINT-0515-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0515-AC-001 records a reasoned exception or rejects the collision and refuses stale exception publication` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-BLUEPRINT-0516-001` | `BP-BLUEPRINT-0516-AC-001` | `DECISION::BP-BLUEPRINT-0516-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0516-AC-001 reserves room staff and cohort atomically and supersedes with an immutable version` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-DRAFT-001` | `BP-TIMETABLE-DRAFT-AC-001` | `DECISION::BP-TIMETABLE-DRAFT-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-DRAFT-AC-001 keeps draft collisions and stale bases visible without changing the published projection` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0173-R02-AC-001` | `DECISION::BP-TIMETABLE-DRAFT-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0173-R02-AC-001 exposes draft errors and requires deliberate validated publication for the draft operation` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-DRAFT-001` | `BP-BLUEPRINT-0513-R01-AC-001` | `DECISION::BP-TIMETABLE-DRAFT-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R01-AC-001 keeps the draft mapping independent when a publication is withdrawn` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-PUBLISH-001` | `BP-TIMETABLE-PUBLISH-AC-001` | `DECISION::BP-TIMETABLE-PUBLISH-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-PUBLISH-AC-001 exposes exactly one current published version with provenance after races and lost responses` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0173-R03-AC-001` | `DECISION::BP-TIMETABLE-PUBLISH-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0173-R03-AC-001 preserves the published version and requires validated publication on invalid schedules` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-PUBLISH-001` | `BP-BLUEPRINT-0513-R02-AC-001` | `DECISION::BP-TIMETABLE-PUBLISH-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R02-AC-001 keeps publish authority independent of draft view and withdraw` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-VIEW-001` | `BP-TIMETABLE-VIEW-AC-001` | `DECISION::BP-TIMETABLE-VIEW-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-VIEW-AC-001 labels version and freshness for empty stale offline revoked and DST cases and reveals no unauthorized schedule` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0322-R01-AC-001` | `DECISION::BP-TIMETABLE-VIEW-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0322-R01-AC-001 shows observation time and locks or purges the cached timetable within its custody boundary` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-VIEW-001` | `BP-BLUEPRINT-0513-R03-AC-001` | `DECISION::BP-TIMETABLE-VIEW-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R03-AC-001 returns only the currently authorized published or superseding version` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-WITHDRAW-001` | `BP-TIMETABLE-WITHDRAW-AC-001` | `DECISION::BP-TIMETABLE-WITHDRAW-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-TIMETABLE-WITHDRAW-AC-001 marks cached and offline views stale or unavailable and never presents a draft as current` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0173-R04-AC-001` | `DECISION::BP-TIMETABLE-WITHDRAW-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0173-R04-AC-001 prevents withdraw or supersede from bypassing validated publication` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |
| `BP-TIMETABLE-WITHDRAW-001` | `BP-BLUEPRINT-0513-R04-AC-001` | `DECISION::BP-TIMETABLE-WITHDRAW-001` | `PRODUCT-D3-BPB-TERTIARY-TIMETABLE` / `PRODUCT-D4-BPB-TERTIARY-TIMETABLE` | `JEST-CASE backend/src/common/graph-tertiary-timetable-acceptance.spec.ts::Graph tertiary-timetable acceptance BP-BLUEPRINT-0513-R04-AC-001 keeps the four operation mappings independent after a withdrawal` | `timetable_publish_total`, `timetable_resource_conflict_total`, `timetable_view_denied_total`, zero non-published views | withdraw or supersede with notice; re-publish corrected version; native cache purge on boundary |

**Detect, contain, reverse:** detect via the signals and the zero-non-published-view alert; contain by removing the timetable operations from the profile, restricting the tenant, or withdrawing the version; reverse by publishing a superseding version (history retained) and, for native, by cache purge on next observation.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/89-tertiary-timetable`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the exact artifact, expand-only migrations including `btree_gist`, DST rehearsal, concurrent-publish evidence, native custody evidence and recovery rehearsal (wrong publication) are ready; not applicable to the controlled first-school release while the rows stay deferred |
| PRODUCTION-COMPLETE | after a profile enables these rows, authoring, publication, view and withdrawal journeys are healthy through the 28-day observation window that starts at that profile's activation (the OWNER-OPS-001 convention: 99.5 percent of school-hours probe intervals), with zero non-published views, zero double reservations, every `PENDING` cell of FR-018 settled and owned follow-ups |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Decide whether the first school enables timetable (deferred by recommendation) - owner: owner (LB-07 / PROFILE-R1).
- Supply the school timezone/calendar and policy values (allocation model, collisions, margins, notice, custody) - owner: school via LB-07 questionnaire.
- Accept the native custody/expiry policy for cached timetables - owner: product + security (OWNER-UX-001 successor).
- Accept ADR-007 and sign PROFILE-R1/R2 for signed enablement - owner: accountable owner.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

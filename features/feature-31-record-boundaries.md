# Feature: Record Boundaries: Academic, Attendance, Enrolment, Messaging, Report Cards and Statements

**Feature ID:** 31
**BrightPath feature:** BPA-RECORD-BOUNDARIES
**Branch pattern:** `feature/31-record-boundaries`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Each school record kind (calendar, cohort, assignment, resource, attendance session/commit/correction/projection, enrolment, internal transfer, message, report card, statement, write-off) is one exact, versioned, scope-bound transition whose retries, races, revocations and corrections preserve history, disclose the minimum and never create an effect the operation does not own.
**Graph tasks:** PRODUCT-D1-BPA-RECORD-BOUNDARIES (spec) · PRODUCT-D2..D5-BPA-RECORD-BOUNDARIES (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D4/D5); [feature-18](feature-18-finance-adjustments.md) `PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 30, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [BPA-TENANT-ISOLATION](feature-37-tenant-isolation.md) (tenant, school and resource predicates; page completeness); [BPA-ACADEMIC-STRUCTURE](feature-02-academic-structure.md) and [BPA-LEARNER-MEMBERSHIP](feature-22-learner-membership.md) (academic periods, learner membership); [BPA-ACADEMIC-PUBLICATION](feature-01-academic-publication.md) (grade publication feeding report cards); [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md) and [BPA-FINANCE-ADJUSTMENTS](feature-18-finance-adjustments.md) (obligations, settlement, corrections feeding statements and write-offs); [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md) (message classes); [BPA-TYPED-OFFLINE](feature-39-typed-offline.md) and [BPB-API-SYNC](feature-57-api-sync.md) (offline attendance records); [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md) (feature 26, audit atomicity, identifier contract)
**Related:** Feature 30 BPA-PRINCIPAL-CAPABILITIES (grants) is related, not a prerequisite; 20 requirements, 90 acceptance entries: BP-ACADEMIC-CALENDAR/COHORT/ASSIGNMENT/RESOURCE-VERSION-001, BP-INSTITUTION-MODEL-SEMANTICS-001, BP-ATTENDANCE-POLICY/SESSION/COMMIT/CORRECT/PROJECTION-001, BP-BLUEPRINT-0049-001, BP-ENROLMENT-CREATE-001, BP-TRANSFER-INTERNAL-001, BP-MESSAGE-CLASS/DIRECT/GROUP-001, BP-REPORT-CARD-ISSUE/REISSUE-001, BP-STATEMENT-VIEW-001, BP-DEBT-WRITEOFF-001; BP-CAND-0049..0059, 0065, 0087, 0130, 0173, 0178, 0186..0188, 0204..0208, 0215, 0248, 0249, 0267, 0269, 0274, 0282..0285, 0316, 0318, 0351, 0366, 0470, 0471, 0473, 0475, 0478, 0518, 0524, 0529, 0534..0537, 0545; owner decisions LB-07-ACADEMIC, LB-07-ATTENDANCE, LB-07-FINANCE, LB-07-COMMS, OWNER-UX-001-Q2, LB-06-F16, LB-06-F01; CLAUDE.md rule 8 and the recurring correctness invariants (Decimal, soft-delete cascade)

---

## User Stories

### US-31.1: Academic structure versions are exact and never rewrite history
**As a** school administrator  
**I want** to create or supersede a calendar, cohort, staff assignment or bookable resource as one exact version  
**So that** so that overlaps, races, stale edits and expired assignments are refused, old memberships keep their historical labels and dependent writes revalidate against the current version

**Priority:** P1  
**Independent test:** Race two enrolments for the last seat while superseding the calendar; remove a teacher's subject assignment just before a grade save; edit a room that is in use: at most one reservation, the grade save denies, historical references survive.  
**Acceptance scenarios:** see ### US-31.1 under Acceptance Criteria

### US-31.2: Attendance sessions are configured, distinct and complete before commit
**As a** teacher and school administrator  
**I want** to open the right configured session and commit one complete reviewed aggregate with a stable intent  
**So that** so that nobody defaults a learner to present, two same-day sessions never collide, and retries, races and offline replays yield one committed effect or an explicit conflict

**Priority:** P1  
**Independent test:** Open two sessions on one cohort and day; mark deliberately from UNMARKED; commit, lose the response, retry under a new request id: one aggregate, one effect id, a stale roster becomes a typed conflict.  
**Acceptance scenarios:** see ### US-31.2 under Acceptance Criteria

### US-31.3: Attendance corrections append; projections show their denominator
**As a** teacher, head of department and learner  
**I want** to correct a committed register by appending a reasoned version and to see percentages with an explicit numerator, denominator, exclusions and policy version  
**So that** so that history is never overwritten, UNMARKED never counts as absence and no risk, truancy or progression decision is created automatically

**Priority:** P1  
**Independent test:** Correct a committed register twice concurrently (one wins, history intact); compute a projection with zero scheduled sessions (explicit incomplete state, not 100 percent) and with a changed policy mid-calculation (conflict).  
**Acceptance scenarios:** see ### US-31.3 under Acceptance Criteria

### US-31.4: Enrolment and internal transfer create exact memberships without side effects
**As a** registrar-style staff member (school administrator)  
**I want** to create one learner-school-period-cohort membership and to transfer a learner between two authorized sibling schools  
**So that** so that no orphan, duplicate or cross-school record appears, only the approved packet crosses, and no guardian grant, invoice or promotion is created by side effect

**Priority:** P1  
**Independent test:** Enrol a learner for the final seat concurrently with a changed offer: one membership or a typed refusal; transfer with debt and conduct records: history retained, no ambient authority copied.  
**Acceptance scenarios:** see ### US-31.4 under Acceptance Criteria

### US-31.5: Learner data is partitioned by purpose and institution semantics are respected
**As a** school administrator and security reviewer  
**I want** attendance users to receive no clinical, conduct, finance or accommodation data, and non-school institution models never to be coerced into class memberships  
**So that** so that purpose-partitioned disclosure holds and each institution type keeps its own schema

**Priority:** P2  
**Independent test:** Request a learner projection as an attendance-authorized user (attendance only); submit a programme/credit registration as a class membership (explicit unavailable).  
**Acceptance scenarios:** see ### US-31.5 under Acceptance Criteria

### US-31.6: Messages go to a server-derived current audience and keep delivery states distinct
**As a** teacher and guardian (when messaging is enabled)  
**I want** to send and read class, direct and group messages whose audience the server derives at send and dispatch time  
**So that** so that relationship changes, blocks, duplicates and crashes never leak content, duplicate sends or fabricate delivery or read states

**Priority:** P2  
**Independent test:** Change a guardian relationship after the audience snapshot and before dispatch: no former recipient receives content; crash after acceptance: audience and recipient records survive, provider and read states remain distinct.  
**Acceptance scenarios:** see ### US-31.6 under Acceptance Criteria

### US-31.7: Report cards are content-addressed, linked and revocable
**As a** teacher, school administrator and guardian (when enabled)  
**I want** to issue one content-addressed report-card projection from exact published sources and to reissue by correction with lineage  
**So that** so that a source change mid-render fails the issue, a failed channel stays failed, a revoked recipient is denied and no rank or GPA appears

**Priority:** P2  
**Independent test:** Change a grade during rendering (issue fails); correct after issue (linked reissue, both versions retained); fail a delivery channel (publication true, delivery failed).  
**Acceptance scenarios:** see ### US-31.7 under Acceptance Criteria

### US-31.8: Statements are complete, multi-currency and reconstructable; write-offs are bounded
**As a** finance preparer, finance approver and payer  
**I want** to view a stable as-of statement by currency and to approve a write-off under separation of duties  
**So that** so that no obligation is lost to paging, currencies are never silently summed, receipts follow authenticated settlement and a write-off never exceeds headroom or hides history

**Priority:** P2  
**Independent test:** View a statement with settled, pending, disputed and indeterminate amounts across two currencies (grouped, complete); race refund, credit and reversal (never above headroom).  
**Acceptance scenarios:** see ### US-31.8 under Acceptance Criteria

---

### US-31.8: Released report cards go only to guardians who may receive them (J169, PROVISIONAL)

A run is a term and class section's current published issues. One person drafts
its delivery and another releases it. Sending stays off behind configuration.

- **AC-31.8-1** **Given** a person whose stored school grant holds report card release, with a second factor, **When** they open a run, **Then** they see, one page at a time, each learner, the guardians who would receive it, and for the others why not.
- **AC-31.8-2** **Given** a guardian with no live relationship, a disputed one, no account, or no granted `report_card_delivery` consent (never answered counts as no), **When** the run is released, **Then** nothing is addressed to them.
- **AC-31.8-3** **Given** a draft, **When** its author, or a guardian of a learner in the run, releases it, **Then** it is refused; **When** the run changed since the draft, or a newer draft exists, **Then** release answers 409.
- **AC-31.8-4** **Given** a link is disputed or consent withdrawn between draft and release, **When** the release runs, **Then** it reads both again and addresses nothing to that guardian.
- **AC-31.8-5** **Given** no grant, a role label only, another school or tenant, a support session or a missing second factor, **When** any release route is called, **Then** it is refused.
- **AC-31.8-6** **Given** a released run, **Then** each learner has one stored outcome: held because sending is off, or not sent with the reason.
- **AC-31.8-7** (PROVISIONAL) **Given** a guardian on the parental consent page, **Then** `report_card_delivery` is offered per child with one sentence of what is sent and to whom, never pre-selected; never answered counts as no; the same page withdraws it, and a release after the withdrawal addresses nothing to that guardian.
- **AC-31.8-8** (PROVISIONAL) **Given** anyone but the guardian themself (a school administrator or a support session), **When** they write `report_card_delivery` consent for that guardian through any parent consent route, **Then** it is refused and nothing is written.
- **AC-31.8-9** (PROVISIONAL) **Given** grants at two schools, **Then** every release read and write reaches only the acting school (the school header, else the session's single school); with no single acting school it is refused.
- **AC-31.8-10** (PROVISIONAL) **Given** a release intent already used by another draft, **Then** it is refused. A link recorded at another school receives nothing; the release screen says so without naming anyone from that link.

## Requirements

### Functional Requirements

- **FR-001** (BP-ACADEMIC-ASSIGNMENT-001): Assigning or removing a staff member for one subject/cohort/period purpose MUST revalidate every dependent write (grade save, attendance commit) against the current assignment; overlap, stale employment, scope change, removal and concurrent assignment MUST NOT rewrite prior work.
- **FR-001 (assignee without a staff row, PROVISIONAL 2026-12-23, ledger BM-066; owner confirms before main)**: `POST /timetables/assign-teacher` MUST accept a person who has no staff row at the class section's school but holds a live staff role grant there, read inside the write; a sibling school, another tenant, an ended or revoked grant, a guardian or learner grant and an unknown id answer the same 404 and write nothing. A staff member whose staff row is at another school of the tenant is named only when they also hold a live staff role grant at the section's school (assignments never cross sibling leaves); otherwise the same 404. Every assignment counts, per school, only while the person is in live employment at the section's school or holds a live staff role grant there: a staff row at a sibling school keeps nothing alive, and every reader that answers what a person may do, or who teaches the class, MUST refuse or omit them (the reading of "stale employment"). Live employment is a staff row that is not deleted, whose `employment_status` is `active`, `probation` or `on_leave` (`suspended`, `terminated` and any other value do not count), and whose termination, resignation and contract end dates are each empty or not before today on the school calendar (the tenant zone). A STAFF RECORD AT THAT SCHOOL VETOES THE GRANT (PROVISIONAL 2026-12-23, ledger BM-173): the grant counts only for a person with no non-deleted staff record at the school; a person who has one is judged by it alone (live: assignable; suspended, ended, resigned or past a date: refused, whatever grant they still hold). A record at another school vetoes nothing here. Stated cost, fail closed: a person whose old record at the school is ended and who is re-engaged by a grant alone is refused until the record is brought up to date. Not built: suspension does not suspend the person's access grants at the school (only the exit flow ends them), so their other capabilities stay held; a reader-level fence is ledgered under BM-173. The one definition of who may be assigned is `backend/src/teacher/teaching-assignee.helper.ts` (`mayBeAssignedAt` for the save, `assigneesCountingAt` for a list): a read that offers teachers MUST ask it and MUST NOT require a staff profile. The save's refusal is worded `404 Staff profile not found` for every person the rule does not admit; the wording does not mean a staff row is required. The student grade reads and the report card reads MUST apply the same rule to every way of teaching a learner: class subject, subject assignment, section or class homeroom and timetable entry. Replacing the assignment never depends on the previous person still being staff. Homeroom and timetable slots stay staff-only. Known limits, PROVISIONAL: (a) a class section with neither a class nor a programme has no school, so the teacher path of its report cards is refused even to a tenant-wide teacher role (leadership roles are unaffected); (b) not yet under the live employment rule in their homeroom and timetable branches, which still look the staff record up by `deleted_at` only: report card e-mail send, attendance capture and reads, analytics, counselling referral, the student list and guardian relationship checks, and the teacher's homeroom audience. (c) Ledger BM-178: the class message sender check (`isSenderAssignedToClass`) is outside this rule; messaging reads and sends get the one teaching rule in their own later piece.
- **FR-001 (who may be assigned, PROVISIONAL 2026-12-23; owner confirms before main)**: `GET /timetables/assign-teacher/candidates?classId=` MUST sit behind exactly the guard chain and capability of `POST /timetables/assign-teacher` and take the school from the class section as the write does, never from the query. It lists, keyed by `user_id` (what the write takes), each person the write would accept at that school (`assigneesCountingAt`: live staff, and grant holders with no staff record there) as `{ user_id, staff_id (null for a grant-only holder), display_name }`, at most 100 a page, with a keyset cursor. A person a non-live staff record vetoes, a holder at a sibling school and another tenant's holder are not listed. The slot editor's list (`GET /timetables/options/teachers`) stays keyed by staff id and staff-only, because a slot's teacher is a staff record; it lists only staff in live employment.
- **FR-001 (assignment list, PROVISIONAL, ledger BM-296; owner confirms before main)**: `GET /academic/assignments`, the list an assignment is ended or superseded from, is the catalogued operation `academic.assignment.list`. A release-restricted runtime MUST refuse it until an active manifest admits that exact id. It cites `BP-ACADEMIC-ASSIGNMENT-LIST-001`, pending registration, so it is on no release list. It states its keyset paging mode (INV-VERIFY-202). *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
  - Accept: a grant-only teacher is listed and the listed `user_id` is accepted by the write.
  - Accept: a person the veto excludes is neither listed nor accepted by the write.
  - Accept: a caller without the capability gets the same refusal as on the write.
  - Accept: a sibling school's holder and another tenant's holder are not listed, and a section outside the caller's schools answers as unknown.
  - *Staff choices read (FR-001.b, 2026-12-23, PROVISIONAL: CTO ruling 2026-12-23, owner confirms before main).* `GET /academic/staff-choices` MUST admit only a current `BP-ACADEMIC-ASSIGNMENT-001` grant at the school the assignment would be written to, never an impersonated session, and return only the staff id and display name of that school's live staff records (not removed; employment status active, probation or on leave; no termination, resignation or contract end before the school date), at most 100 per page with a name search and a keyset cursor. Every query carries the tenant predicate and every staff query the school predicate; a cursor naming a row outside them answers exactly as a cursor naming no row. *Verified by:* `backend/src/academic-versions/academic-setup-reads.FR-001.spec.ts`.
  - *Portal assignment pickers (FR-001.a, 2026-12-23).* The assignment screen MUST take the staff member from the list of B1229-AC5 (amended 2026-12-31 at the join; `GET /academic/staff-choices` serves the class teacher choice of FR-001.d) and the cohort version, also in "supersede assignment", from the published cohorts of `GET /academic/cohorts` (at most 100, the screen says when more exist). Each list is asked for only while the capability projection admits the id its route needs (`BP-ACADEMIC-ASSIGNMENT-001`, `BP-ACADEMIC-COHORT-001`). Neither form has a free-text id field. *Verified by:* `apps/portal/src/tests/setup-pickers/portal-setup-journey.test.tsx`.
  - *Class teacher of a section (FR-001.c, 2026-12-23, PROVISIONAL: CTO ruling 2026-12-23, owner confirms before main; ledger BM-105).* A cohort purpose with no subject, naming the class teacher of a class section, is one BP-ACADEMIC-ASSIGNMENT-001 assignment. `GET /academic/class-teachers` (at most 100, keyset cursor bound to caller, tenant and school), `PUT /academic/class-teachers/:sectionId` and `DELETE` of the same MUST admit only a current `BP-ACADEMIC-ASSIGNMENT-001` grant, never an impersonated session, and act only on active sections of the resolved school. The staff member named MUST be one `GET /academic/staff-choices` returns for that school on the school date, so stale employment revalidates the write (BP-ACADEMIC-ASSIGNMENT-AC-001). Every refusal of a section or a person is one not-found answer. A write changes the section's class teacher and nothing else, with one audit fact. `POST /imports/staff/assign-class-teacher` MUST apply the same rules, with the teacher of the section's own school, and answer not-found instead of an empty success. *Verified by:* `backend/src/academic-versions/class-teacher.FR-001.spec.ts`.
  - *Class teacher limit in the database (FR-001.e, 2026-12-31, PROVISIONAL).* The database MUST refuse to store a class teacher on a class section unless the value names a staff record, by its id or its account id (both forms are read by the teaching relationship), of the section's tenant and of the school of the section's class or programme, not removed, employed (`active`, `probation` or `on_leave`) and not past a termination, resignation or contract end date (one day of allowance for tenant time zones). Clearing is always admitted; a row whose class teacher is unchanged is not re-judged. *Verified by:* `supabase/migrations/tests/academic_class_teacher_scope.test.mjs`.
  - *Portal class teachers (FR-001.d, 2026-12-23, PROVISIONAL: CTO ruling 2026-12-23, owner confirms before main; ledger BM-105).* The assignment screen MUST list the sections of `GET /academic/class-teachers` under "Class teachers" only while the capability projection admits `BP-ACADEMIC-ASSIGNMENT-001`, let the class teacher be chosen by name from `GET /academic/staff-choices` (`PUT`) or cleared (`DELETE`), and show a refusal without changing the row. No id is typed. *Verified by:* `apps/portal/src/tests/setup-pickers/class-teachers.test.tsx`.
- **FR-002** (BP-ACADEMIC-ASSIGNMENT-001): A teacher acting after assignment expiry, or a payer requesting pickup or clinical data, MUST be denied; support access needs its own time-bound approval and alert; moving an assignment across leaf schools with only source authority MUST be refused.
- **FR-003** (BP-ACADEMIC-CALENDAR-001): A school academic-year/term calendar MUST be created or superseded as one versioned record; overlapping terms, invalid local dates and concurrent edits MUST leave exactly one authoritative version with full prior history and MUST NOT break a published dependency. PROVISIONAL (BM-085, BM-156; feature 24's migration order says nothing about years or terms): `terms` rows carry no school, so publishing a calendar version writes them only when the publishing school is the tenant's only school and is itself the root (the test year creation uses, plus no other active school). Then it writes, in the same transaction, one `terms` row per term of that year, keyed by year and term number and marked with that school; a later version updates the same rows. PROVISIONAL (BM-230): the derived terms of a year are exactly what its published version says, so a dropped number that no row references is retired (kept, never deleted, never current, not listed), a dropped number any row references refuses the publish whole (409 `ACADEMIC.TERM_IN_USE`, naming the number), and the dates of a publish may overlap no active term of the year that it does not rewrite. A publish whose number is held by a typed term or another school's derived term MUST be refused whole (409, naming year and number), a term label over 100 characters refused (422), and a publish whose dates would overlap a term entered by hand, in any year of the tenant, refused whole (409, naming both terms). For any other tenant the publish succeeds as a versioned calendar, writes and checks no `terms` row, and the response MUST say so (`legacy_terms`); those schools keep their hand-entered terms. Rows written before a second school was added stay as written and are no longer updated. The label routes MUST refuse to edit or delete a derived term, and the database MUST refuse it from every other writer. The current term is the one set current by hand, otherwise the term whose dates contain the school's today, otherwise none; a reader with none MUST say there is no current term and MUST NOT fall back to another term.
  - *Academic year list (FR-003.b, SUPERSEDED 2026-12-31 at the join: `GET /academic/calendar-years` is the one read of B1229-AC1 below; the root-school year list was removed). Year creation (`POST /academic/calendar-years`) is unchanged.*
  - *Portal year choice and creation (FR-003.a, 2026-12-23).* The calendar screen MUST take the academic year from `GET /academic/calendar-years` and offer "create academic year" (`POST /academic/calendar-years`, one `intent_id` per reviewed draft), the choices from the list of B1229-AC1 and creation only while the capability projection admits `BP-ACADEMIC-CALENDAR-001`, and continue with the year the server returned. A refusal keeps the draft. No year id is typed. *Verified by:* `apps/portal/src/tests/setup-pickers/portal-setup-journey.test.tsx`.
- **FR-004** (BP-ACADEMIC-CALENDAR-001): Draft errors MUST be visible to the editor and publication MUST be a deliberate, validated action that preserves the published version; example curricula (CBC, KCSE, WAEC, term shapes) MUST NOT configure an unrelated tertiary/TVET institution.
- **FR-005** (BP-ACADEMIC-COHORT-001): A class/cohort MUST be created or superseded in exactly one academic period with a valid level and capacity; period, level, capacity, sibling-school and concurrent-change cases MUST NOT create an invalid or cross-scope cohort. While levels move to the versioned model, a valid level is a code of an active legacy grade level of this school, or a level of this school's level structure in force on the school's calendar date (feature 24 migration order step 4, "dual-read", `features/feature-24-locale-policy.md:320`); a code of another school's or another tenant's structure, or of a structure whose window has not begun or has ended, is refused.
  - *Portal version actions (FR-005.a, 2026-12-23).* The portal MUST offer "supersede cohort" only while the capability projection admits `BP-ACADEMIC-COHORT-001`, and "supersede assignment" and "end assignment" only while it admits `BP-ACADEMIC-ASSIGNMENT-001`: the capabilities the three routes require. A hidden control is not authorization; the route decides. *Verified by:* `apps/portal/src/tests/version-actions/portal-version-actions.test.tsx`.
  - Acceptance `FR-005-AC-COHORT-LIST-ROW` (PROVISIONAL, ledger BM-296): `GET /academic/cohorts`, the cohort pickers' read, is catalogued under its own pending id, states `LIVE_KEYSET` and pages at most 100 inside the caller's school. *Verified by:* `backend/src/release-catalogue/release-catalogue-last-piece-reads.spec.ts`.
  - *The cohort is the class (FR-005.b, 2026-12-23, PROVISIONAL, ledger BM-081 and BM-085; owner confirms before main).* Publishing or superseding a cohort version MUST derive, in the same transaction, one class and one class section of that school, keyed by the cohort's stable identity and the academic year of its calendar version, and marked with that identity; a failed derivation MUST fail the publication. The class takes the school, academic year, the active grade level of the level code, the cohort name and the version's capacity; the section takes the same values with no suffix. Occupancy is still counted from memberships, and no student-to-section row is created. A name longer than 100 characters MUST be refused (422) and nothing is truncated. A name that another class or section of the tenant already holds in that academic year (a typed row or another cohort) MUST refuse the whole publication (409) naming the year and the name; an existing row is never overwritten or adopted. Academic years are creatable only for a standalone root school, so the supported case has no cross-school collision. A supersede in the same academic year updates name, grade level and capacity in place; a supersede that moves the cohort to another year creates that year's class and section and sets the earlier year's derived rows inactive, never deleted or re-pointed. A cohort published before this requirement receives its class at its next supersede; nothing is backfilled. (PROVISIONAL, ledger BM-198; owner confirms before main.) Where the level code is valid but the school has no active grade level of that code (tenant, school, code case-sensitive) and the cohort has no derived class, the publication MUST succeed and derive no class or section, while every other derivation failure still fails it; once an active grade level of that code exists, the next publication of that cohort derives the class, with no background job and no backfill. Where the cohort already has a derived class, a supersede to such a level MUST be refused (409, `ACADEMIC.COHORT.GRADE_LEVEL_MISSING`, naming the level code) with nothing written; no live class is left stale or retired as a side effect. A supersede to a level that has an active grade level updates the class and section; a capacity below the learners already placed is refused under FR-005 (`ACADEMIC_COHORT_CAPACITY_BELOW_MEMBERS`). The publication's response MUST carry `class_derivation`: `DERIVED`, or `SKIPPED_NO_ACTIVE_GRADE_LEVEL` when it derived none; the cohort's list and history reads MUST say `DERIVED` when the class of that cohort and academic year exists and `NONE` when none does, naming no cause. On a derived row only the class teacher and room number may be changed (a request that repeats the other stored values is accepted and writes only those two); a changed name, code, year, grade level or capacity, deletion and deactivation MUST be refused (409). *Verified by:* `backend/src/academic-versions/feature31-FR-005b.cohort-class.repo-contract.test.ts`.
  - *Portal calendar version picker (FR-005.d, amended 2026-12-31 at the join).* The cohort screen MUST take the calendar version, also in "supersede cohort", from the list of B1229-AC4, asked for only while the capability projection admits `BP-ACADEMIC-CALENDAR-001` or `BP-ACADEMIC-COHORT-001`; each B1229 list is likewise asked for only while its route's capability is admitted. No calendar version id is typed. *Verified by:* `apps/portal/src/tests/setup-pickers/portal-setup-journey.test.tsx`.
  - *Portal grade level picker (FR-005.c, 2026-12-23).* The cohort screen MUST take the grade level code, also in "supersede cohort", from the levels of the version in force today (`GET /academic/level-structures/in-force` for the session school), asked for only while the capability projection admits `BP-ACADEMIC-LEVEL-001`, and send the code. A school with no level in force is told so and linked to the class levels screen; there is no free-text field. *Verified by:* `apps/portal/src/tests/setup-pickers/portal-setup-journey.test.tsx`.
  - *Server-offered choices (FR-005.b, b1229, J046 to J048).* The calendar, cohort and assignment screens MUST NOT ask a person to type a record id. Every academic year, published calendar version, staff member and published cohort version is chosen from a list the server answers, and the id sent is the one in that answer. A list that could not be read says "Could not load. Try again." with a retry, and one the school's release does not offer says "This is not available in your school's release."; neither is shown as empty. A list longer than one page offers the next page.
  - *Class form under a school grant (P1-3, 2026-12-31, PROVISIONAL, ledger BM-296).* For a holder of the `BP-ACADEMIC-COHORT-001` school grant, `/admin/classes` MUST have a menu entry and MUST read its classes from `GET /classes/form/classes`, its grade levels from `GET /classes/form/grade-levels` (both limited to the granted schools, grade levels also the tenant-wide ones) and its academic years from `GET /academic/calendar-years`. Without the grant the two form routes answer 403. A caller without the grant keeps the role-admitted lists as before. *Verified by:* `backend/src/classes/class-form-reads.route-grant.spec.ts`, `apps/portal/src/tests/pages/admin-classes-grant.test.tsx`.
    - **B1229-AC1** `GET /academic/calendar-years` answers the tenant's academic years, each with the published calendar version of the caller's granted school or `null` when that school has none. It admits a stored `BP-ACADEMIC-CALENDAR-001` or `BP-ACADEMIC-COHORT-001` grant and refuses a holder of neither. Another tenant's year and a sibling school's calendar never appear. Pages hold 25 rows by default and at most 100.
    - **B1229-AC2** `GET /academic/assignments/staff-choices` answers id, staff number and name of the caller's granted school's staff, and nothing else about them. It admits a stored `BP-ACADEMIC-ASSIGNMENT-001` grant only. Deleted staff, another school's staff and another tenant's staff never appear. Pages hold 25 rows by default and at most 100. It lists only people the assignment write accepts: no one whose employment, resignation or contract has ended (2026-12-31).
    - **B1229-AC3** The calendar screen chooses the academic year from B1229-AC1.
    - **B1229-AC4** The cohort screen, its publish form and its "supersede cohort" form, choose the published calendar version from B1229-AC1.
    - **B1229-AC5** The assignment screen chooses the staff member from B1229-AC2, and the published cohort version, in the publish form and in the "supersede assignment" form, from `GET /academic/cohorts`.
    - *Release:* the two new reads cite the pending requirement ids `BP-ACADEMIC-YEAR-CHOICES-001` (criterion `BP-ACADEMIC-YEAR-CHOICES-AC-001`) and `BP-ACADEMIC-STAFF-CHOICES-001` (criterion `BP-ACADEMIC-STAFF-CHOICES-AC-001`). They are on no release list, so a release-restricted runtime refuses them (ledger BM-242; supervisor ruling 2026-12-23, owner confirms before main). PROVISIONAL.
  - *Screen reads and the school administrator's route (FR-005.b, b1231, J046 to J048).* PROVISIONAL.
    - **B1231-AC1** The four other reads the three screens call, `GET /academic/calendars`, `GET /academic/calendars/{id}/validation`, `GET /academic/cohorts` and `GET /academic/assignments`, each have one release catalogue row citing its own pending requirement id (`BP-ACADEMIC-CALENDAR-LIST-001`, `BP-ACADEMIC-CALENDAR-VALIDATION-001`, `BP-ACADEMIC-COHORT-LIST-001`, `BP-ACADEMIC-ASSIGNMENT-LIST-001`; criterion ids of the same form). They are on no release list, so a release-restricted runtime refuses them until a manifest admits the operation. Each of the three list answers states `pagination: LIVE_KEYSET`: a keyset over the last id (cohorts, assignments) or below the last version number (calendars), at most 100 rows a page.
    - **B1231-AC2** Over the composed application, a school administrator who holds only the stored grant reads and writes the cohort and assignment screens (publish, supersede, end). The teacher is invited, accepts and is hired through product routes. Refused and writing nothing: a signed-in person without the grant, a request naming another school, and a request carrying a support (impersonation) token. The assignment's checks of cohort and staff read on the write's own transaction, so a publish needs one database connection.
    - **B1231-AC3** The staff record an assignment needs is made through the product by the same administrator: the assignment screen offers the hire act (feature 17 D17-HIRE) for a member of the school who holds a staff role and has no record, then lists that record as a choice. It is offered only with `BP-GRANT-ISSUE-001`. `POST /staff` is not that path: it admits the grant at the door (feature 30, staff creation on a school grant) and still refuses on the hire-date rule.
- **FR-006** (BP-ATTENDANCE-COMMIT-001): Committing a session MUST be one complete reviewed aggregate with stable `intent_id`, bound `idempotency_key`, base/roster/policy versions and declared `ZERO_OR_ONE` effect cardinality; unmarked, added or removed learners, concurrent edits, stale policy or assignment, duplicate transport attempts under distinct `request_id` values, lost responses, restarts and offline replays MUST target the same aggregate and atomically commit the same sole server-issued `effect_id`, or conflict, reject or remain reconcilably indeterminate, with no missing or fabricated mark and no extra effect.
- **FR-007** (BP-ATTENDANCE-COMMIT-001): A stale roster submission MUST NOT overwrite another teacher's commit; default learners stay unmarked, a bulk present operation (only if a later approved attendance policy enables one; none exists in FIRST_SCHOOL_PORTAL_V1, see Blueprint Reconciliation C11) requires deliberate confirmation, and both versions stay recoverable; selecting absent MUST create no unapproved guardian message.
- **FR-008** (BP-ATTENDANCE-COMMIT-001): An offline replay after a roster change MUST return a typed roster conflict, preserve intent as a conflict and never default missing learners to present; a lost acknowledgement reconciles one complete roster intent with the current assignment instead of replaying arbitrary HTTP; native course capture without a preload/queue bound or custody rule MUST refuse before any saved/available UI; storage exhaustion, interrupted migration, revoked relationship, principal/tenant switch and device loss retain permitted intent or an explicit lock/repair/loss state and never show another principal's data or invent a server commit.
- **FR-009** (BP-ATTENDANCE-COMMIT-001): Reuse of attendance capture/commit identifiers for a course session MUST NOT be treated as approval: course-enrolment, evidence-source and eligibility criteria remain separate and each reused operation keeps its own criterion.
- **FR-010** (BP-ATTENDANCE-CORRECT-001): A correction MUST append one authorized, reasoned version superseding a committed aggregate; prior version and provenance remain immutable and a stale or concurrent correction, removed authority, notice/appeal or lost response yields one correction outcome with no timed undo and no in-place overwrite.
  Reopened register (J045): when the marking screen opens a session that is already committed, the portal MUST read `GET /attendance/configured-sessions/:id/commit` to its last page and offer each learner's current version for correction; a refused read offers no correction. *Verified by:* `apps/portal/src/tests/pages/attendance/J045.reopen-committed-register.test.tsx`.
  Committed record, committer (J045): the committed-register read MUST say who committed, as the person the commit record itself stores (`committed_by`), never one inferred from a session, log or audit row. It returns exactly two values: `person_id` (that stored reference) and `display_name`, the person's name read under the caller's tenant predicate, or null when no profile of that tenant holds a name (never another tenant's). It MUST NOT return an email, phone, national id or any other field of the person. The reference and name are read only after the session and commit resolve inside the caller's tenant and authorized school; another school's or tenant's session returns nothing. The only source of `display_name` is that person's profile bound to the caller's tenant, shown only while the person is still in that tenant: the profile is not archived AND they hold a role row, or a current, unrevoked access role grant (a named grant alone is not membership, feature 30 AS-CG5) in that tenant made after every staff exit of theirs that has taken effect there (the database's `profile_has_active_tenant_membership` rule, narrowed for what a staff exit leaves behind; a profile still bound to the tenant is not proof, because a staff exit keeps the binding). A staff exit removes role rows but leaves access grants, so a grant already made when the exit was carried out, at any school, is left over and is not proof (an exit is an `hr_exit_transitions` row in state `effected`; it can be carried out after it was due, so the instant is the later of its `effective_at` and the instant the fence ended the employment, `hr_employments.updated_at`); the exit record does not say whether it reached one school or the whole tenant, so the read fails closed. A scheduled or cancelled exit removes nothing. Otherwise (the committer has left the tenant by staff exit, deprovisioning or any other removal, or been erased) the value is null while `person_id` stays. A move to another school of the same tenant does not remove the name where the membership there is a role row or a grant made after the exit. The read MUST NOT take a name from any other table, account record or metadata (including `public.users`), which erasure may not clear.
- **FR-011** (BP-ATTENDANCE-POLICY-001): A school MUST publish or supersede its attendance policy (session kinds and `configured_session_id`s, enabled statuses, completeness, optional bulk, projection and correction rules) as one version; duplicate or reserved ids, invalid statuses or transitions, default-present behavior, in-use version changes and rollbacks MUST preserve prior aggregate interpretation and keep disabled bulk/status operations absent.
- **FR-012** (BP-ATTENDANCE-POLICY-001): No "mark all present" and no default-present: every learner starts UNMARKED and is marked deliberately (LB-07-ATTENDANCE).
- **FR-013** (BP-ATTENDANCE-PROJECTION-001): Attendance views and reports MUST use an explicit numerator, denominator, exclusions, period, timezone and policy version; session aggregation, unmarked/excused treatment, changed policy and incomplete data MUST be labeled and MUST NOT create automatic truancy, conduct, risk or progression decisions; UNMARKED never counts as absence.
- **FR-014** (BP-ATTENDANCE-PROJECTION-001): Zero scheduled sessions or a cancelled/excused correction MUST return an explicit denominator/completeness state, never division by zero or a misleading 100 percent; weighted-credit and accommodation rules bind one coherent version set and stale inputs return a conflict or incomplete state.
- **FR-015** (BP-ATTENDANCE-PROJECTION-001): A learner sees only their own course percentages with exact denominator, source version and truthful incompleteness; a warning appears only when the warning-display capability is approved and a reasoned warning exists; instructors see only assigned rosters.
- **FR-016** (BP-ATTENDANCE-PROJECTION-001): Exports MUST be generated from one authorized as-of cohort with exact denominator/source versions, approved suppression, redaction, audit and size bounds; a partial or substituted input MUST NOT produce a complete artifact; retrieval independently re-checks caller, purpose and object and never claims recall of disclosed bytes; small or intersecting cohorts follow the same suppression across rows, counts, charts and exports and another school's data never enters a trend.
- **FR-017** (BP-ATTENDANCE-SESSION-001): Opening/selecting a session MUST return one configured session aggregate for an authorized cohort, date and assignment; two same-day sessions remain distinct, learners initialize UNMARKED retaining roster and policy versions, and a wrong session/date/timezone, removed assignment, duplicate open or stale roster MUST NOT select or overwrite another aggregate.
- **FR-018** (BP-BLUEPRINT-0049-001): Learner data MUST be purpose-partitioned and minimally disclosed: an attendance-authorized user requesting a learner projection MUST receive no clinical, conduct, finance or accommodation payload, and correcting demographics MUST NOT rewrite issued history.
- **FR-019** (BP-DEBT-WRITEOFF-001): A write-off MUST be approved as one exact action under a separately approved policy with preparer/approver separation, reason, threshold, currency, notice/appeal, tax/accounting treatment and concurrent-payment handling; it MUST prevent excess and hidden deletion and keep original receipts attributable.
- **FR-020** (BP-DEBT-WRITEOFF-001): Refund, credit and reversal racing on one settled source MUST NOT exceed remaining headroom, and a provider refund timeout stays indeterminate (amounts are exact `Decimal`, serialized as strings with ISO currency).
- **FR-021** (BP-ENROLMENT-CREATE-001): Enrolment MUST create one exact learner-school-period-cohort membership from an authorized prerequisite; a concurrent or replayed enrolment, capacity or period change, cross-school cohort or partial conversion yields one membership or a typed refusal and no orphan record.
  Prerequisite reads (PROVISIONAL, pending registration `BP-ENROLMENT-PREREQUISITE-READ-001`, ledger BM-041; the owner confirms and registers it before main): the reads of one school's published prerequisite kinds and of one learner's unused prerequisite records MUST cite that pending id, never `BP-ENROLMENT-CREATE-001`, which is on release list A and would let every list-A release selector enable them. No release list may name the pending id, so no release selector reaches either read, and in a release-restricted runtime each MUST be refused unless a signed release manifest lists its operation. In development and test they are served to a holder of the enrolment capability at one school.
- **FR-022** (BP-ENROLMENT-CREATE-001): Enrolment MUST emit no guardian or payer grant, invoice, transport/boarding/activity placement, school email or marketing consent, and a duplicate or lost-response retry MUST NOT repeat the conversion; moving an application from submitted to enrolled with an opaque score MUST be refused (separate human decision, offer and capacity/acceptance transitions).
- **FR-023** (BP-ENROLMENT-CREATE-001): Each atomic row MUST carry explicit applicability and evidence (no blanket not-applicable) for duplicate contacts, conflicted reviewer, revoked relation, capacity race, ambiguous payment and interrupted transfer/batch cases; reuse of school admission endpoints for tertiary applications leaves inquiry, equivalency and waitlist requirements open.
- **FR-024** (BP-INSTITUTION-MODEL-SEMANTICS-001): Tertiary and TVET institution models MUST retain their own semantics: a programme/module/credit registration or competency evidence request MUST NOT be coerced into a school class membership, and an unsupported type MUST yield an explicit unavailable outcome pending its own schema and acceptance.
- **FR-025** (BP-MESSAGE-CLASS-001): A class/cohort message MUST go to a server-derived current audience: a caller-supplied parent list, recipient role or priority flag MUST NOT expand the audience or gain emergency authority; a stale roster or assignment, sibling class, guardian/learner relationship or partial audience failure preserves per-recipient authorization and outcome.
- **FR-026** (BP-MESSAGE-CLASS-001): A relationship change after the audience snapshot and before dispatch MUST revalidate recipient and channel authority and reveal nothing to a former recipient; files require accepted object ids; a partially materialized audience distinguishes estimates, exclusions and committed recipients and duplicate dispatch resumes the same operation; after a crash the durable audience and recipient records survive and provider and read states stay distinct.
- **FR-027** (BP-MESSAGE-DIRECT-001): A direct in-app message MUST be within a server-derived two-party audience and purpose; an unrelated relationship, blocked or revoked participant, duplicate or lost send, unsafe content or attachment failure MUST NOT disclose, duplicate or fabricate delivery.
  Status: disabled in V1 per OWNER-COMMS-001; refusal and guards proved (`backend/src/record-boundaries/messages/FR-027.v1-disabled-guards.spec.ts`, `backend/src/record-boundaries/messages/message-v1-release-gate.spec.ts`). Built-and-enabled standing remains NOT_PROVEN; these proofs do not enable the row or close its later-profile concurrency and read-history requirements.
- **FR-028** (BP-MESSAGE-DIRECT-001): After guardian relationship revocation or blocking, search and historical conversation reload MUST return only currently allowed data and no hit count; a restart and replay of one local message yields one accepted append or a visible rejection and local save never displays provider delivery or authenticated read.
- **FR-029** (BP-MESSAGE-GROUP-001): A group message MUST be within an explicitly managed group where membership at send, read and effect time, participant changes, history visibility, concurrent send and removal are explicit and school/tenant scoped; the shared audience, caller-list, relationship-change, blocking and crash rules of class and direct messages apply.
  Status: disabled in V1 per OWNER-COMMS-001; refusal and guards proved (`backend/src/record-boundaries/messages/FR-029.v1-disabled-refusal.spec.ts`, `backend/src/record-boundaries/messages/message-v1-release-gate.spec.ts`). Built-and-enabled standing remains NOT_PROVEN; group management and history/removal semantics require a later approved profile.
  Refused send (built behind the same disabled row): a send refused because an active member was not covered by the send check has no effect (no message, realtime event or daily-limit slot), so a resend under the same `Idempotency-Key` is checked again and stores at most once. Proof: `POST /messages` cases in `backend/src/messages/messages-send.membership-race.spec.ts`.
  Group rules (decided 2026-12-23; they apply to a conversation of the explicit type `group` and do not enable the row):
  - FR-029 rule 1 (manager): only the group's creator, while a current member, and a staff member holding the group-manage operation for the group's school MUST be able to add or remove another member. A participant or account role name MUST grant nothing. A member MAY leave on their own behalf. No grant source gives the group-manage operation today, so the staff path refuses every request.
  - FR-029 rule 2 (join boundary): a member MUST see only messages sent after that member last joined, in history, the conversation preview, search, notifications and unread counts. Being added again MUST NOT reveal anything sent before the new join. A member MUST NOT be able to report a message sent before that join.
  - FR-029 rule 3 (removal): a removed member MUST lose access to the group and its history, including reading, editing, retracting and listing versions of their own messages, and MUST NOT keep message text in notifications. Messages they sent MUST stay visible to the remaining members.
  - FR-029 rule 4 (record): every addition (including the members named when the group is created) and every removal MUST be recorded with who acted, whom it affected and when, in the same transaction as the membership change.
  Proof: `backend/src/messages/group-message-rules.repo-contract.test.ts`.
- **FR-030** (BP-REPORT-CARD-ISSUE-001): A report card MUST be generated and issued as one content-addressed projection from exact published source versions, binding source, cohort, policy, template, locale and hash; repeated generation, concurrent source change, wrong period/template/curriculum, partial render or cross-scope access produces the same exact document or a typed failure.
- **FR-031** (BP-REPORT-CARD-ISSUE-001): A grade changed during rendering or an unapproved rank/GPA field MUST fail the issue; a client-generated PDF or incomplete renderer result MUST NOT be issued; a failed recipient channel after valid issue leaves publication true and delivery failed and a revoked guardian is denied retrieval.
- **FR-032** (BP-REPORT-CARD-REISSUE-001): Correcting or reissuing a report card MUST create a linked, content-addressed reissue while retaining both versions and receipts; supersession, revoked access, download loss and source correction present only the current authorized issue, with no overwrite and no unapproved rank field.
- **FR-033** (BP-STATEMENT-VIEW-001): A statement MUST be a scoped multi-currency obligation/settlement view with a complete stable cohort, row currency, source version, cap or estimate and authorization made explicit; currencies MUST NEVER be silently summed and a filtered, paginated view and an export of the same as-of cohort MUST agree exactly by currency.
  - *Portal, statement viewer (FR-033.a, 2026-12-23).* A person who holds `BP-STATEMENT-VIEW-001` and no role label MUST reach the statements on `/finance/reports` from the menu and open one learner's statement with no school on their profile: the portal sends no school and the server scopes the learner list to the schools of the grant. Before a learner is chosen the screen reads the learner list and no other finance route; without the capability the screen is refused and nothing is read. *Verified by:* `apps/portal/src/tests/pages/finance/finance-approver-screens.test.tsx`.
- **FR-034** (BP-STATEMENT-VIEW-001): Original invoice, settlement and correction facts MUST remain reconstructable (no mutable balance replacing them); paging MUST NOT remove an obligation from the total; a success redirect or accepted request MUST NOT produce a settled receipt, an authenticated settlement creates one attributable content-addressed receipt and separate delivery operations, a correction issues a linked version and retrieval revalidates the recipient's current authority.
- **FR-035** (BP-TRANSFER-INTERNAL-001): A learner transfer between two authorized sibling leaf schools MUST require independent source and destination authority, reveal only the approved packet, keep the two decisions distinct and never grant both schools unintended scope; response loss, partial handover, revocation and rollback/forward recovery reconcile the same transition without copying the full profile, reusing source relationships or overwriting source history.
- **FR-036** (BP-TRANSFER-INTERNAL-001): A transfer with debt and conduct records MUST retain protected history without copying ambient source-school authority or automatically linking payer or guardian grants.
- **FR-037** (BP-ACADEMIC-RESOURCE-VERSION-001): A bookable room/resource definition MUST be one effective-dated, stable-identity version within one operational school leaf with exact versioned capacity, availability/calendar and accessibility/safety attributes and evidence provenance; defining a resource MUST NOT reserve capacity, grant access or certify physical safety.
- **FR-038** (BP-ACADEMIC-RESOURCE-VERSION-001): An in-use change MUST preserve historical timetable/booking references and report invalidated future bookings for explicit revalidation; an unverified or expired safety assertion MUST remain labelled and MUST NOT satisfy the separate booking/publication safety gate; wrong-school references, invalid values and stale edits MUST refuse and a retry after response loss returns the same version.
- **FR-048** (BP-ENROLMENT-CREATE-001, portal screen): The Classes and Cohorts screen MUST offer the enrolment acts only to a person whose live capability projection admits `BP-ENROLMENT-CREATE-001`; a role label neither shows nor hides them, and without the capability no act is shown and none of its reads are made. A holder publishes the school's prerequisite policy, picks a learner from one bounded, searchable page of the student list, authorizes one prerequisite of a published kind and enrols that learner into a published cohort, and types no identifier. A failed read is shown as a failed read, never as an empty list. The kinds offered are those of the school's published policy (FR-041), so a return visit needs no new publication; when that read is refused or fails, publishing on the visit still works.
  - Acceptance `FR-048-AC-PICKER-KEYSET` (PROVISIONAL, ledger BM-296): the learner picker reads `GET /students/picker`, admitted only by the stored grant path of the learner list and scoped by the same school predicate, with name or admission-number search, keyset paged at most 100 (`LIVE_KEYSET`). *Verified by:* `backend/src/students/students-picker.spec.ts`.
- **FR-040** (BP-ENROLMENT-CREATE-001, INV-VERIFY-191): Each portal write of the enrolment acts (policy draft, policy publication, prerequisite authorization, enrolment) MUST treat a 5xx, 408, 429 or lost answer as outcome unknown: it claims neither success nor failure, keeps the same intent and the same request for the retry, and holds the choices that would change that request until it is answered. A coded 4xx refusal is shown in plain words without the server's text, and the next attempt uses a new intent.
- **FR-041** (BP-ENROLMENT-CREATE-001, published policy read): `GET /enrolment-prerequisite-policies/published` MUST return the current published prerequisite policy of the one school the caller's live grant of `BP-ENROLMENT-CREATE-001` names, with tenant and school predicates and the school never taken from the request. A school with no published policy answers an empty result, not an error. A caller with no grant, a grant holder of another tenant, a caller naming another school and an impersonated session are refused; a sibling school's holder reads only its own policy; a caller whose grants name several schools is refused with a coded conflict.
- **FR-042** (BP-ENROLMENT-CREATE-001, cohort membership list): `GET /enrolment-memberships?cohort_version_id=` MUST list the memberships of that cohort across its versions, only inside the schools of the caller's live grant of `BP-ENROLMENT-CREATE-001`, as a keyset page of at most 100 with the learner's name and admission number and the date of any recorded end. A cohort version of a sibling school or another tenant is not found; a caller with no grant and an impersonated session are refused; a removed learner's name is not returned.
- **FR-043** (BP-ENROLMENT-CREATE-001, portal member list): Under the enrolment action the screen MUST list the memberships of the chosen cohort (FR-042), one page at a time, each with a link to its withdrawal page that is shown only when the projection admits `BP-PROGRESSION-WITHDRAW-001`. A failed read is shown as failed, never as an empty cohort.
- **FR-039** (BP-REPORT-CARD-ISSUE-001): While a report-card delivery operation (policy publication or delivery observation) has no release-catalogue binding, it MUST refuse with `RELEASE.OPERATION.DISABLED` before any record is read or written.
- **FR-040** (BP-REPORT-CARD-ISSUE-001): A delivery decision MUST be made by a person the school or institution has named as approver for the `report_card_delivery` family, acting inside their own tenant and school scope, with a non-blank reason, evidence and provenance, and different from the evidence subject named in the decision. With no named approver the decision refuses; a role label grants nothing; an incomplete actor identity or a school outside the actor's scope gives the same not-found answer as an absent record.
- **FR-041** (BP-REPORT-CARD-ISSUE-001): The delivery channels and eligible recipient relationships MUST come only from an immutable policy version the institution published, with no default. A new version appends on the expected base version with a window that does not start in the past and starts later than the previous one; an expired version never revives an older one; with no effective version the observation refuses. Stored versions MUST NOT be updated, deleted or truncated, preparer and publisher differ, and direct client roles have no access.
- **FR-042** (BP-REPORT-CARD-ISSUE-001): A delivery observation MUST be appended only for the current published issue, to a linked guardian who has a user account and a published relationship, on a published channel. It records PENDING (outcome unknown) or FAILED with a failure code, never a provider-confirmed state; neither the issuer nor the recipient records it; publication is unchanged; a correction appends and supersedes only the latest observation of the same issue, channel and recipient.
- **FR-043** (BP-REPORT-CARD-ISSUE-001): A delivery decision MUST be applied once under its stable intent id, in one serializable transaction with its audit fact. An exact repeat by the same actor with current recipient authority returns the stored record without consulting a newer policy; a different request or actor under the same intent refuses; a concurrent commit answers an explicit retry; an unapplied schema answers a pending-migration refusal, never success; an observation without a valid server time refuses.
- **FR-044** (BP-REPORT-CARD-ISSUE-001): Every delivery read and write MUST carry the tenant and school of the actor (the guardian link carries the tenant; its school is bound through the issue). A record of another tenant or school is never read, replayed or superseded, and nothing is written for it.
- **FR-045** (BP-REPORT-CARD-ISSUE-001): A delivery policy MUST be published from a stored draft: the preparer is the signed-in person who saved the draft (never a value in the publication request), the draft is append-only and applied once under its intent id, the published content is exactly the draft's, and the publisher differs from the preparer. For an observation the evidence subject is the issue's stored issuer, never a request value.
- **FR-046** (BP-REPORT-CARD-ISSUE-001): The delivery routes (prepare a draft, list a school's drafts with their content for the approver, publish one, list versions, record an observation, list an issue's observations) MUST take the tenant and person from the session and the school from the caller's authorized scope, accept only declared fields, and refuse with `RELEASE.OPERATION.DISABLED` while uncatalogued. Each of the three lists MUST be a `LIVE_KEYSET` page (API_DESIGN_SPEC section 1): a `limit` of default 25 and at most 100 rows, an opaque `cursor` naming a row of the same caller scope (any other value is refused), a newest-first order with the row id as tie-break, `next_cursor` and `pagination` in the answer, and no page number, offset or total.
- **FR-047** (BP-ATTENDANCE-COMMIT-001): The classes offered to a person for marking MUST be exactly classes of the current academic year that the commit would admit: the person holds `BP-ATTENDANCE-COMMIT-001` by a live stored grant in the class's school, tenant and school read from the store and never from the request, and, for a teacher grant, is assigned to the class now (homeroom teacher of the class or of one of its sections, or a live teaching assignment). A role label row is neither required nor sufficient. An ended or revoked grant offers nothing, a grant never reaches a sibling school, another teacher's classes are not listed, and an impersonated session is refused. The list is a `LIVE_KEYSET` page of at most 100 classes that states that mode and never offsets live rows: it takes `limit` and `cursor` only, its cursor is bound to the caller, the tenant and the granted schools, and any other cursor, whether it names a class inside the caller's scope, one outside it or none, is refused alike before any class is read.
- **FR-049** (BP-ACADEMIC-COHORT-001, PROVISIONAL, ledger BM-296): `GET /classes/:id` MUST also admit a live stored school grant of `BP-ACADEMIC-COHORT-001`, returning only rows of the granted schools and only the columns a picker shows. Role holders keep the answer they had. A support session is refused.
  - Acceptance `classes.class.read`: the grant holder is admitted inside the granted school; no grant, a grant in another tenant, a support session and a sibling school are refused. *Verified by:* `backend/src/common/school-holder-list-door.BP-ACADEMIC-COHORT-001.http.spec.ts`.

### Correcting a mark on a submitted register (BP-ATTENDANCE-CORRECT-001, FR-010)

FR-010 above is the correction rule: one authorized, reasoned version is appended, the prior version and its provenance stay immutable, and nothing is overwritten in place. This section applies it to the register that phone capture writes (`attendance_records` with `attendance_entries`), which the configured-session correction operation does not reach (CTO decision, 2026-12-23).

1. A correction is a separate operation, made online only. A sync replay is unchanged: it still refuses to change an existing mark of a register that is no longer a draft, and any entry on an approved register.
2. Only a `submitted` or `completed` register is corrected. A draft is edited as before. An approved register, and any other status (a published one included), refuses until its approver reopens it.
3. The caller holds BP-ATTENDANCE-CORRECT-001 in the register's school and is permitted to mark that class (the BP-ATTENDANCE-CAPTURE-001 grant and the class relationship). A role name grants nothing. A register that is missing, another tenant's, another school's or a class the caller may not mark gets one refusal.
4. A non-blank reason is mandatory (LB-07-ATTENDANCE).
5. The stored entry is version 1 and no correction rewrites it. Corrections are versions 2 and up, appended. The effective mark is the highest version. The older reasoned entry edit (`POST /attendance/entries` and `/attendance/entries/bulk` with `correction_reason`) still changes a mark that has no correction yet, keeps the prior value in its audit fact and does not move the version number; this departs from FR-010's "nothing is overwritten in place" and is open for an owner decision. A correction request therefore names both the version and the mark the caller saw (`base_version_no`, `base_status`). If either is no longer current, or the register was written after it was read, the correction is a typed conflict and nothing is appended.
6. A repeated request with the same `intent_id` returns the version it already appended and adds none; the same `intent_id` with a different request is refused.
7. The school's published attendance policy supplies `correction_window_days`, counted from the register's `marked_at`. No published window means no correction: BrightPath supplies no default (LB-07-VALUES).
8. Reopening is a separate, reasoned, idempotent operation by the register's approver: a person who holds a current BP-ATTENDANCE-POLICY-001 grant in the register's school (the school administrator; no attendance-approval capability exists) and also passes the approval gate (INV-AUTHZ-037). A role name alone grants nothing, and no teaching assignment is needed. It returns an approved register to `submitted` and changes no mark.
9. Both operations stay disabled until every reader of a register's marks reports the effective mark.
10. The effective mark is the status of the highest correction version when one exists, and the stored entry's status otherwise. Every reader of a mark reports it: register, session and learner reads, counts, rates, reports, exports, and the offline and sync copies, including the version by which a client learns that a copy changed. A correction is read under the tenant and the school of its entry.
11. The original stays in history and is shown as such, never lost: a read of the entry itself (a register read or write answer, the learner's own record, a sync conflict) names the stored status of a corrected entry as `original_status`, and the learner's data export carries the stored entry and every version. A count, rate, report row or session summary carries the effective mark only, once.
12. Approval stores no mark of its own and rewrites none: an approved register with a correction answers with the corrected value, and a later read does too. A correction on an approved register is refused (rule 2) and leaves every mark as it was.
13. An in-place edit or a sync replay never changes a mark that has a correction: one that carries the effective mark leaves the stored entry as it is, and one that carries another mark is a typed conflict.
14. A reader that cannot read the corrections fails; it never answers with the stored mark as though it were effective. While the correction tables are not applied, the answer is the named 503 of INV-CONTRACT-008.
15. A register that has left draft never returns to draft, by direct update or by sync replay. So after a reopening, as after any submission, an existing mark changes only with a reason that keeps the prior value.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ACADEMIC-ASSIGNMENT-001`, `BP-ACADEMIC-COHORT-001`, `BP-ENROLMENT-CREATE-001`, `BP-MESSAGE-CLASS-001`, `BP-MESSAGE-DIRECT-001`, `BP-MESSAGE-GROUP-001`, `BP-REPORT-CARD-ISSUE-001`, `BP-REPORT-CARD-REISSUE-001`, `BP-TRANSFER-INTERNAL-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-ACADEMIC-CALENDAR-001`, `BP-ATTENDANCE-CORRECT-001`, `BP-ATTENDANCE-POLICY-001`, `BP-ATTENDANCE-PROJECTION-001`, `BP-ATTENDANCE-SESSION-001`, `BP-DEBT-WRITEOFF-001`, `BP-STATEMENT-VIEW-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-ATTENDANCE-COMMIT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..013 | none |
| `BP-BLUEPRINT-0049-001`, `BP-INSTITUTION-MODEL-SEMANTICS-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-ACADEMIC-RESOURCE-VERSION-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The graph binds this package to 20 requirements and 90 acceptance entries. FIRST_SCHOOL_PORTAL_V1 enables ten of the requirements (calendar, cohort, assignment, enrolment, attendance policy/session/commit/correct/projection, statement view); five are owner-decision candidates (report cards, messaging), two are list C (internal transfer, write-off) and three are full-scope rows outside the profile (resource version, institution semantics, purpose partitioning). The Release Status section is generated from the register and the profile.
- Declared graph write paths for this package are 114 files under `backend/src/common/**` (shared primitives). The domain modules that own these records (attendance, academic, enrollments, messages, grades, finance, students) are not in the declared write set, so domain-journey anchors are `new_paths` and the catalogue write boundary needs amendment before implementation (open item).
- Attendance runs in the portal, online-only, for the first cohort (OWNER-UX-001-Q2, LB-06-F16); native attendance stays the target surface and its offline admission is post-launch. The offline scenarios are specified now and proved on fixtures so native admission is evidence work later.
- Attendance safety defaults are decided (LB-07-ATTENDANCE): no default-present, no mark-all-present, register commits only when complete, corrections append with a mandatory reason. School values (register kinds, status codes, who may correct) come only from the school's signed-off written practice.
- The first school has no learner, guardian or applicant logins (staff-only cohort); messages, report-card delivery and guardian statements are therefore disabled, and the learner/guardian-facing scenarios are specified for later profiles.
- Money is exact `Decimal` serialized as a JSON string with an ISO currency per row; no implicit conversion; verify `@db.Decimal` vs `@db.Date`/`@db.Timestamptz` on the correct model before any date or money change (recurring invariant).
- Student soft-delete cascades only to active memberships; financial and academic history is retained by design and withdrawn students are not removed from financial reports or grade exports.
- Existing-roster onboarding is an open spec gap in the profile (section 9; owner decision F-01 Path 1, `BP-LEARNER-ONBOARD-001`); `BP-ENROLMENT-CREATE-001`'s "authorized prerequisite" is therefore either an accepted offer or the onboarding row once decided.
- Catalogue operation ids are assigned by LB-09; domain paths are proposals alongside current neighbouring routes.

## Edge Cases

- Final seat race with a changed cohort capacity: compare-and-set on the cohort capacity version; one membership, one typed refusal.
- Academic term created across a daylight-saving or timezone boundary: local dates and times are validated in the school timezone; `@db.Date` columns are not shifted by UTC conversion.
- Teacher assigned to two cohorts at once with an overlap: allowed only if the policy permits; each commit revalidates its own assignment.
- Two sessions on the same cohort and day (morning and per-lesson): distinct aggregates; retrying one never selects the other.
- A learner added to the roster after the device loaded it: offline replay returns a typed roster conflict; the learner is not defaulted to present.
- A learner withdrawn after marking: history retained; the withdrawn learner stays in the register and in financial and grade exports as recorded (soft-delete cascades only to active memberships).
- Percentage with zero scheduled sessions: explicit incomplete state, no division by zero.
- Small cohort export (for example fewer than the approved suppression threshold): suppressed consistently in rows, counts, charts and exports.
- Message to a class whose roster changed after the audience snapshot: revalidated at dispatch; former recipients see nothing.
- Report-card source grade corrected after issue: a linked reissue; the old artifact is retained, never overwritten.
- Statement view across paging: obligations are complete in the total regardless of page.
- Refund timeout from a provider: indeterminate state; original receipts remain attributable; no second refund.
- Write-off racing a payment: headroom compare-and-set; the later action sees the reduced balance or a typed conflict.
- Transfer response lost then consent revoked: the same transition is reconciled or aborted; no full-profile copy.

## Success Criteria

- **SC-001**: For each academic record kind, a raced or stale write produces at most one authoritative version with full history and 0 rewrites of prior memberships.
- **SC-002**: For attendance, 0 learners are ever defaulted to present; retrying one commit under N distinct request ids yields exactly 1 aggregate and 1 server-issued effect id; a stale roster yields a typed conflict in 100 percent of cases.
- **SC-003**: A correction never mutates a prior version (0 in-place updates); projections always state numerator, denominator, exclusions, period, timezone and policy version, and create 0 automatic risk, truancy or progression outputs.
- **SC-004**: Enrolment and transfer emit 0 guardian grants, invoices, placements, emails or consents by side effect, and 0 orphan records after any race or partial failure.
- **SC-005**: Messages reveal 0 content to a former recipient after a relationship change, and local save never shows provider delivery or read.
- **SC-006**: A report card source change during rendering yields 0 issued artifacts; each correction yields exactly 1 linked reissue with both versions retained.
- **SC-007**: Statements never sum across currencies (0 mixed-currency totals), and a filtered paginated view equals its export by currency.
- **SC-008**: A write-off, refund, credit or reversal never exceeds remaining headroom in any race.
- **SC-009**: All 90 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-RECORD-BOUNDARIES.json` and `check_specs.py` agree row for row.
- **SC-010**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Records here are the core tenant data of a school; every operation is tenant AND leaf-school AND resource scoped.

| Rule | Requirement |
|---|---|
| **Predicates** | Every read, count and write carries `tenant_id` and the applicable ADR-006 leaf-school and resource predicates explicitly; backend Prisma bypasses RLS. Aggregates and counts use the same predicates; a tenant-only filter is never sufficient. |
| **Sibling schools** | Cohorts, assignments, rooms, sessions, enrolments and messages never cross sibling leaves; transfer is the only cross-leaf operation and needs independent source and destination authority. |
| **Roles** | Teachers act only within current assignments; school administrators configure; finance preparer and approver are separate principals; exam officer exists only if LB-07 says so; learners and guardians (when enabled) read only their own via relationships. Role labels grant nothing (feature 30). |
| **Purpose partitions** | Attendance, clinical, conduct, finance and accommodation are separate purposes; a projection returns only its purpose payload (0049). |
| **Group root** | A group-root grant never implies leaf record access. |
| **Time** | Dates and times are evaluated in the school timezone; effective versions determine meaning; history is never rewritten. |
| **Operator** | The platform operator has no school-content capability. |
| **Delegation ceiling** | A grantor cannot delegate a record capability beyond their own school scope. |

---

## Key Entities

- **Academic calendar / term version, cohort (class), staff assignment, resource (room) version**: effective-dated, versioned, stable identity.
- **Institution model**: school class membership vs programme/module/credit registration vs competency evidence; each its own schema.
- **Attendance policy version / configured session / roster snapshot / aggregate / commit intent / correction version / projection**: aggregate states UNMARKED, PRESENT, ABSENT, EXCUSED... as configured by policy.
- **Enrolment (membership)**: learner x school x period x cohort.
- **Transfer**: source decision, destination decision, approved packet, handover record.
- **Message and audience snapshot, recipient operations, delivery and read states**: class, direct, group.
- **Report card issue / reissue**: content-addressed artifact with lineage and delivery operations.
- **Statement / obligation / settlement / correction / receipt**: per-currency facts; write-off with approval record.

---

## API Requirements

Domain operations are proposed target classes alongside current neighbours; `catalogue_operation_id` by LB-09; DTOs validated with unknown fields rejected; mutations carry `intent_id` + bound `idempotency_key`; lists paginate at most 100 per page; effectful operations declare effect cardinality (attendance commit and payment initiation are `ZERO_OR_ONE`).

| Operation class | Method and path (proposed / neighbour) | Auth / predicate | Result and errors |
|---|---|---|---|
| Publish/supersede calendar, cohort, assignment, resource | `POST /academic/calendars`, `/cohorts`, `/assignments`, `/resources` (+ `.../supersede`) | capability + tenant + school | 201 version; 409 stale/overlap (typed); 422 invalid local time |
| Attendance policy publish | `POST /attendance/policies` | `attendance.policy.publish` | version; rejects duplicate/reserved session ids |
| Open/select session | `POST /attendance/sessions` | assignment + cohort + date | 200/201 aggregate; duplicate open returns same |
| Commit session | `POST /attendance/sessions/:id/commit` | assignment, roster/policy versions | 200 effect id; 409 roster conflict (typed); idempotent replay returns existing |
| Correct | `POST /attendance/sessions/:id/corrections` | correction capability | appended version; 409 stale |
| Projection / report / export | `GET /attendance/projections`, `POST /attendance/exports`, `GET .../exports/:id` | purpose + scope; separate generate/retrieve capabilities | explicit denominator; suppression; non-disclosing 404 |
| Enrol / transfer | `POST /enrolments`, `POST /transfers`, `.../source-decision`, `.../destination-decision` | prerequisite + capability; dual authority for transfer | one membership or typed refusal |
| Messages | `POST /messages/class`, `/direct`, `/group`; `GET` threads | relationship + audience derivation | 202 accepted; delivery/read states separate |
| Report cards | `POST /report-cards/issues`, `.../reissues`; `GET` | published sources; capability | content-addressed id; typed render failure |
| Statements / write-off | `GET /finance/statements`, `POST /finance/writeoffs` | finance capability; separation of duties | currency-grouped as-of view; headroom-bound |

Current neighbours include `backend/src/attendance`, `academic`, `enrollments`, `messages`, `grades`, `finance` modules. Errors use the single envelope (feature 25); authorization lookups are non-disclosing; rate limits apply to all public/auth-adjacent endpoints, and every authenticated mutation and export has a per-actor bucket (provisional defaults until LB-34 calibrates them for one school behind a shared NAT: attendance commit and correction 60/min per actor, enrolment and version publish 30/min per actor, export generation 5/hour per actor, statement and projection reads 120/min per actor; `429` carries `Retry-After` and is never converted into a lost commit, since the retry reuses the same `intent_id`).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7)** is the V1 surface for the enabled rows: *Academic setup* (calendar, cohorts, assignments; draft errors listed, Publish disabled until valid, effective dates shown), *Attendance* (session picker; register grid starting UNMARKED with deliberate marking, keyboard-complete; Commit disabled until complete; conflict dialog showing both versions; Correct dialog requiring a reason), *Attendance reports* (numerator/denominator/exclusions/policy shown beside every percentage; incomplete states labelled), *Enrol learner* (single entry; typed refusal messages), *Statements* (per-currency groups with as-of date; no cross-currency total). States everywhere: loading skeleton, empty, error with correlation id, denied (absent from navigation and denied by the server), offline ("This needs a connection. Nothing is saved on this device."). **Committed record (J045).** On a committed or closed configured session the portal MUST show, read-only and from `GET /attendance/configured-sessions/{id}/commit` alone, when the record was committed, how many marks it holds, the current version of each mark with its history, and who committed it: the display name the read returns in `committed_by`, or the words "not provided by this record" when the name is null or the field is absent; a person identifier is never shown as a name. The read is made while the projection admits either capability its route accepts: `BP-ATTENDANCE-CORRECT-001`, the requirement the release catalogue binds to it, or `BP-ATTENDANCE-PROJECTION-001`; correcting stays with `BP-ATTENDANCE-CORRECT-001`. While the projection is loading the section shows a loading state, and a failed or stale projection shows "Could not load. Try again." with a retry, never that the record is not available. Each committed mark names its learner by the same label as the session roster (never one label for every learner) and carries its own history; after a saved correction the record is read again, so the row and its history show the same versions. A refused or failed read is never shown as an empty record.

**Native (Material 3), later profile**: attendance capture/commit queue with "Saved on this phone / Reached the school / Needs attention" states, roster-conflict screen, timetable view; no default-present anywhere.

**Learner/guardian screens (later profiles)**: own attendance with denominator, report cards, statements.

Accessibility: WCAG 2.2 AA; register grid operable by keyboard and screen reader (row/column headers, status announced); touch targets 48 dp; status never colour-only; low-bandwidth (paginated, no heavy assets).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Tenant-scoped (`tenant_id`, applicable `organization_id`), RLS enabled, migrations only under `supabase/migrations/` (reversible, expand/contract). Existing tables remain; required properties are:

- Versioned config tables (`academic_terms`/calendar versions, cohorts, assignments, resources) with `effective_from/to`, `version`, `parent_id`, exclusion constraints preventing overlaps per school, and no in-place edit of an in-use version.
- `attendance_policy_versions`, `attendance_sessions` (unique `(cohort_id, date, configured_session_id)`), `attendance_aggregates` (state default UNMARKED, roster/policy version ids), `attendance_commits(intent_id, effect_id, aggregate_id, base_version)` with unique `(tenant_id, intent_id)`, `attendance_corrections(supersedes_id, reason NOT NULL)` append-only.
- Enrolment unique on (`learner_id`, `organization_id`, `period_id`); transfer tables with distinct source and destination decisions; no copied profile.
- Messages: `message_audience_snapshots`, `message_recipient_operations`, delivery and read states as separate columns/tables.
- Report cards: `report_card_issues(content_digest, source_digests, template_hash, supersedes_id)` unique on digest.
- Finance: obligations/settlements/corrections as append-only facts with `numeric` amount + `currency char(3)`; no mutable balance column as authority; write-off with `approved_by != prepared_by`.
- Dates use `@db.Date` where the model says so; verify on the correct model before any change. Soft-delete cascade touches active memberships only.
- Control-plane class: none new.

---

## Security, Privacy & Offline

**Threats.** Cross-school or cross-tenant record access; stale or duplicate commits; defaulting learners present; in-place history rewrite; attendance used to infer risk or conduct; message audience expansion; report-card tampering or rank leakage; currency mixing and headroom overruns; transfer granting both schools scope; export of partial data labeled complete; offline queue leaking another principal's data.

**Controls.** Explicit predicates and sibling fixtures; idempotency with `ZERO_OR_ONE`; compare-and-set on versions; append-only corrections; purpose-partitioned projections; server-derived audiences revalidated at dispatch; content-addressed artifacts with lineage; exact decimals with per-row currency; dual-authority transfer; export suppression and re-authorized retrieval; per-principal queues with lock/repair/loss states.

**PII classes.** Learner identity and attendance (confidential, minors), grades and report cards (confidential), finance (restricted), messages (confidential), clinical/conduct (restricted; excluded from these projections).

**Audit events (atomic).** Version publish/supersede, commit, correction, enrol/transfer decisions, message dispatch, report-card issue/reissue, statement export, write-off, denied cross-scope access (count only).

**Offline-capable portion.** FIRST_SCHOOL_PORTAL_V1: none (online-only; attendance in the portal retries online with the same `intent_id`). For a later native profile: only attendance capture/commit as allowlisted generated operation records with durable intent, roster-version binding, explicit conflict/indeterminate states and custody-aware quarantine/purge; never arbitrary HTTP; a missing queue bound or custody rule refuses before any "saved" UI. Recovery point: server-acknowledged commits only; unsynced device marks are lost with the device and the UI says so.

---

## Non-Functional Requirements

**Performance (profile evidence, not defaults).** Register screens for a cohort of the profile limit (up to 1,500 active enrolments in the school) must load and commit within budgets measured on a current, obtainable low-end Android phone and a school desktop on a constrained network (OWNER-UX-001); list endpoints paginate at most 100; projections and exports are bounded jobs with size caps; no figure is asserted here. **Attendance measurement gate (OWNER-UX-001-Q2):** if the first measurement on the named low-end Android phone over the constrained network profile cannot complete a register commit for a 50-learner class end to end, the attendance rows (policy, session, commit, correct, projection) are withdrawn by narrowing receipt rather than shipped unmeasured; once measured, p95 thresholds are frozen from that measurement and recorded as profile evidence (LB-24).

**Scale.** One school: up to 1,500 learners, 150 staff; attendance aggregates per day per session; export size bounded; design supports many schools by indexes on (tenant, school, date, cohort).

**Availability / RPO / RTO.** Commits are single transactions with the audit fact; RPO per LB-32; a lost response is resolved by the same intent id. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

**Localisation.** School timezone and calendar from LB-04; English-only UI in V1 with keys; long, multi-part names; local number/date formats (`BP-GLOBAL-AC-009` fixtures); RTL-ready layout.

**Accessibility.** WCAG 2.2 AA.

**Data retention.** Academic and financial history retained by design; attendance and messages per the legal matrix (no default number); report cards and statements retained with lineage; withdrawn learners remain in financial and grade records.

---

## Observability & Operations

- **Logs:** structured, redacted; no names, marks or amounts; opaque ids, operation, outcome, correlation id.
- **Metrics:** `attendance_commit_total{outcome}`, `attendance_roster_conflict_total`, `attendance_unmarked_default_total` (must be 0), `enrol_refused_total{reason}`, `message_audience_revalidated_total`, `report_card_render_failed_total`, `statement_currency_mixed_total` (must be 0), `headroom_conflict_total`, `export_suppressed_total`.
- **Alerts:** any default-present write; any in-place update to a committed aggregate; orphan membership; mixed-currency total; audit fact missing for a transition; suppression bypass.
- **SLOs:** per enabled journey (attendance commit success and latency, enrolment, statement view) from OWNER-OPS-001/LB-33; thresholds come from measurement.
- **Runbooks:** "attendance commit stuck/indeterminate", "roster conflict resolution", "reissue a report card", "refund timeout reconciliation", "transfer handover interrupted".
- **Support tooling:** support sees states and counts, never marks, grades or amounts; break-glass is time-bound and alerted.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss during commit | timeout | "Not confirmed yet"; nothing saved on device in V1 | Retry with same `intent_id`, new `request_id` | Status read; one aggregate |
| Provider outage (payments, messages) | provider-degraded code | Delivery/settlement pending; core record intact | Separate delivery/settlement operation | Retry/reconcile |
| Partial write | atomic transaction | None visible (rolled back) or per-item status | Retry reproduces declared effect set | Reconcile nodes |
| Duplicate request | key + digest | Same result | Existing result | none |
| Concurrent edit (roster, version) | compare-and-set | Typed conflict with both versions | Intent preserved | Reasoned correction |
| Lost response | timeout after effect | "Checking" | Same intent/effect identity | Authenticated status |
| Revoked access mid-flow | next boundary | Action removed; replay denied | Initiated effects reconciled | New grant |
| Roster changed under offline marks (later profile) | roster version compare | Roster conflict screen | Intent kept as conflict | Teacher resolves |
| Render fails midway (report card) | renderer error | No artifact issued | none issued | Retry binds one hash |
| Settlement unknown | provider status | Pending reconciliation | No receipt until authenticated | Reconcile |
| Transfer handover interrupted | state machine | Pending with next step | Same transition reconciled | Resume or abort |

---

## Rollout, Migration & Feature Flags

- **Gating:** calendar, cohort, assignment, enrolment, attendance (policy, session, commit, correct, projection) and statement view are list-A operations for the first school behind the ADR-007 envelope and owner receipts; report cards and messaging are owner-decision candidates (default off); transfer, write-off, resource versions, institution models stay disabled. Per-operation kill switches; reads for already committed data remain available when a write is disabled.
- **Migration order (expand/contract):** (1) add version/effective-date columns and constraints in report-only; (2) backfill existing rows as version 1 with provenance; (3) unique intent and effect constraints on attendance commits; (4) switch writers to append-only corrections; (5) enforce; (6) contract after one release. Reversible at each step.
- **Data import:** first-school roster arrives through the onboarding decision (F-01 Path 1); any import is a reviewed, hash-verified batch creating memberships and never edits history.
- **Rollback:** disable enforcement flags; never delete committed aggregates, corrections or receipts.
- **Release order:** D2 policy boundary -> D3 common primitives -> D4 domain journeys -> D5 acceptance.

---

## Dependencies, Risks & Open Questions

**PROVISIONAL (J077 report card data, 2026-12-29; the owner confirms).** `GET /reports/report-card-data/{studentId}/{termId}` has no portal use and is not built: the portal does not assemble report cards in the browser (FR-031 bars issuing a client-generated PDF). The bulk action on `/reports` queues the server document through `GET /report-cards/class/{classId}/bulk` and follows the job at `GET /queues/jobs/{jobId}/result`; admission, entitlement and release refusal are the server's, unchanged. No client chooses the sections of an issued document.

**Upstream:** BPA-ACADEMIC-STRUCTURE, BPA-LEARNER-MEMBERSHIP, BPA-ACADEMIC-PUBLICATION, BPA-FINANCE-COLLECTION/ADJUSTMENTS, BPA-COMMUNICATION-MODERATION, BPB-API-SYNC; owner decisions LB-07 values, F-01 onboarding. **Downstream:** timetable, grade publication, reports, tertiary attendance (BPB-TERTIARY-ATTENDANCE-CAPTURE/DECISIONS), LMS.

| Risk | Mitigation |
|---|---|
| Default-present or mark-all creeps in | No such status/operation; metric must be 0; tests |
| Lost update on rosters | Roster/policy version binding and compare-and-set |
| History rewrite by "fix" scripts | Append-only corrections; constraint tests |
| Currency mixing or float drift | Exact decimals; per-row currency; oracle tests |
| Cross-school leak via counts/exports | Predicates + suppression + sibling fixtures |
| Spec gap: existing roster onboarding | Owner decision F-01 Path 1; this spec treats prerequisite as accepted offer or onboarding row |
| Write-set mismatch (common only) | Declared `new_paths`; catalogue amendment |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Existing-roster onboarding row and batch (F-01, LB-05 rows `BP-LEARNER-ONBOARD-001/-BATCH-001`): owner/independent reviewer. (2) Which attendance values (registers, statuses, correction window): the school (LB-07-ATTENDANCE, due 2026-11-13). (3) Are report cards in the observation window: owner. (4) Suppression threshold: counsel/LB-08. (5) Amend graph write paths: engineering lead.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-SUPPRESSION** (DECIDED-PENDING-EVIDENCE). Minimum cohort / suppression thresholds (31 Q4, 45 a, 49 Q1, 63 Q2, 87). **Decided value:** One platform rule, applied identically to rows, counts, totals, exports and error messages, with complementary suppression across filters: any aggregate that leaves the school's own authorised staff (alumni directory, outcomes, public, regulator or cross-school views) is suppressed below 10 people (deny mode: no rows and no count); staff-internal learner aggregates (class and cohort reports, grade distributions, participation indicators) are suppressed below 5 learners. Counsel or school policy may raise either floor, never lower it. Feature 45's differencing budget (at most 50 distinct filter combinations per principal per day) and 60-second withdrawal propagation apply to the alumni directory. Evidence that changes it: counsel's matrix or the school's signed policy setting a higher floor.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-22-5** (DECIDED). How existing learners enter the first school's roster (22, 31 Q1; profile section 9 gap). **Decided value:** LB-06-F01 Path 1: BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001 (at most 1,500 items, validate then commit, restartable, composite create-and-enrol subject to the second reviewer), school administrator only, typed or pasted, no file, minimum data, nothing historical imported.
- **O-31-3** (DECIDED). Are report cards in the observation window? **Decided value:** No by default (OWNER-EXPORT-001 Option A); the observation window is placed to avoid a report-card cycle, and Option B is considered only under its stated trigger.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Version/effective-date rules, UNMARKED-only defaults, append-only correction rule, denominator rule, currency grouping rule, headroom rule | D2 `graph-record-boundaries-policy-helper.spec.ts` |
| Integration (real PostgreSQL) | Idempotency interceptor and effect ids, natural-key locks and exclusion constraints, scope helpers with sibling fixtures, complete-read and keyset pagination, exact-money/currency decorators, time/timezone helpers, storage-object content addressing, pii-mask | D3 declared `backend/src/common/**/*.spec.ts` |
| Contract | OpenAPI/clients: operation DTOs only, decimals as strings with currency, identifiers carried unchanged | D3 `controller-contract-invariants.spec.ts` + shared suite |
| Domain journey | Per-record-kind scenarios in attendance, academic, enrollments, messages, grades, finance, students | D4 `backend/src/<domain>/*.record-boundary.spec.ts` (new) |
| Flutter | Roster conflict and offline replay (later profile) | D4 `apps/flutter/test/core/offline/attendance_roster_conflict_test.dart` (new) |
| Device (Flutter integration) | Offline attendance replay on a low-end Android phone: the later-profile proof when a native profile admits offline attendance; deliberately NOT an anchor here, because every D5 anchor must be runnable for the enabled online V1 rows | planned `apps/flutter/integration_test/attendance_offline_replay_test.dart` (not in the anchors file) |
| Acceptance | All 90 entries end to end | D5 `graph-record-boundaries-acceptance.spec.ts` |
| Security | Two tenants x two sibling schools; IDOR; export suppression; message audience expansion | D3-D5 |

**Gates:** canonical backend verification `run` then `check`; `bash scripts/ci-local-gates.sh` (tsc gate); coverage 99/99/99/81; `openapi-freshness`; semgrep ratchet (no default-present, no float money, no unscoped Prisma query); god-file caps; Flutter `FLUTTER_SUPPRESS_ANALYTICS=true flutter test`; spec-clause gates. **Mutation proof** for each anchor (revert the guarded behavior, watch fail, restore, watch pass).

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: another teacher's commit or a forged guardian relationship (assignment/relationship re-checks). Tampering: in-place edits of committed marks, grades, receipts (append-only; content addresses). Repudiation: atomic audit with actor, reason and version. Information disclosure: cross-school reads and counts, export of partial data, message content to former recipients, small-cohort identification (predicates, suppression, revalidation). Denial of service: huge exports or audience materialization (bounded jobs, size caps, rate limits). Elevation: transfer granting both schools scope, enrolment creating grants (dual authority; no side-effect grants).

**OWASP mapping.** API1 BOLA, API3 property-level, API4 resource consumption, API5 function-level authorization, API6 sensitive business flows (enrolment, write-off), API9 inventory; ASVS V4, V5, V8, V11 (business logic); privacy-by-design for minors' data.

**Tooling.** Semgrep: forbid default `present` writes, float arithmetic on money, Prisma queries on scoped tables without tenant+school predicates, UPDATE on committed aggregate tables; ratchet may not grow. Secrets: none new. Dependencies: PDF/renderer libraries for report cards need licence, maintenance and CVE review and a sandboxed, allowlisted renderer; none added by this spec. SBOM unchanged until a renderer is chosen. Least privilege: export/rendering jobs run with a narrow role; support has no mark, grade or amount visibility.

---

## Code Quality & Consistency

Layering: controller (DTO + Swagger) -> service -> helpers in each domain module, with shared primitives only in `backend/src/common` (idempotency interceptor, `natural-key-lock.helper`, `organization-scope.helper`, `complete-read.helper`, `keyset-pagination.helper`, `exact-money.decorator`, `canonical-currency.decorator`, `tenant-timezone.util`, `time-of-day.helper`, `utc-calendar-day`, `storage-object`, `pii-mask.util`, `student-target-access.helper`, `lock-live-student.helper`). Reuse the existing attendance (`attendance-teacher-scope.helper.ts`), academic, enrollments, messages, grades, finance modules and the portal `MarkAttendance*`, `attendance-marking-guard.ts` and Flutter `features/attendance` code; do not fork them. Errors via `DomainException` with registered codes (for example `attendance.roster_conflict`, `enrolment.capacity_exceeded`, `statement.currency_mixed_forbidden`). Naming: `*.helper.ts`, `*.service.ts`. Caps: services 200, controllers 150, portal 300, Flutter lib 200 lines (the long attendance screens are extracted, not grown). Generated code untouched. Consistent with features 25, 26, 29, 30 and 32.

---

## UX Content, Design System & Accessibility

Web: MUI v7 (`sx`/`styled()`, existing tokens): a register grid with row/column headers, status chips with text labels and a visible "UNMARKED" state; Commit disabled until complete with a plain explanation ("3 learners are not marked yet"); conflict dialog showing both versions side by side; Correct dialog with a required reason. Native (later profile): Material 3 list with large touch targets and explicit saved/reached/needs-attention states. Microcopy examples: "Nobody is marked present for you. Tap each learner." / "Someone changed this register after you opened it. Review the differences." / "This percentage is 18 of 20 sessions (excludes 2 excused). Based on policy v3." / "Statement shows each currency separately." Localisation: school timezone and local formats, long and multi-part names, keys for later languages, RTL-ready logical layout. Low bandwidth: paginated registers, no heavy assets, optimistic UI never shows "saved" before acknowledgement. WCAG 2.2 AA: keyboard grid navigation, screen-reader announcements for mark changes, 4.5:1 contrast, status never colour-only, 48 dp targets; tested with axe (Playwright), NVDA and TalkBack.

---

## Compliance & Data Governance

**Data classes.** Learner identity and attendance (children's data, confidential), grades/report cards (confidential), finance (restricted), messages (confidential), staff assignments (internal); clinical/conduct/accommodation excluded from these projections. **Minimisation.** Purpose-partitioned projections; exports suppress small cohorts; messages minimal in push (feature 26). **Lawful basis / consent.** The school as controller (LB-08 matrix) - public interest/contract; no consent default; guardian consent flows are a later profile. **Retention and deletion.** Academic and financial history retained by design; attendance/messages per the matrix (no default numbers); soft-delete cascades only to active memberships; legal hold supersedes. **Subject access / export / correction.** Corrections append; access requests answered through the school with the as-of projection; disclosed bytes cannot be recalled. **Cross-border.** None added. **Processor obligations.** Supabase/Vercel; no new processor in V1 (no messaging or payment provider). **Audit trail.** Atomic audit facts and disclosure receipts. Links: LB-08, LB-07, OWNER-EXPORT-001.

---

## Documentation & Support

Swagger decorators on all touched operations; regenerated OpenAPI and client projections; `UX_SPEC.md` attendance section kept as the UNMARKED reference (and the stale Flutter comment fixed); teacher guide "Taking and correcting attendance" (including why no one is marked present for you), administrator guide "Setting up the year, classes and assignments", finance guide "Reading statements by currency"; runbooks listed under Observability; release notes: attendance runs in the portal online-only in the first release; `docs/architecture/OFFLINE_SYNC.md` updated for the roster-version conflict rule; `PLATFORM_INVARIANTS_SPEC.md` clauses for UNMARKED-only defaults and append-only corrections added with the first fix; support script keyed by correlation id.

---

## Blueprint Reconciliation

BLUEPRINT.md sections 2.4-2.9 (core-school aggregates, attendance, report cards, exact money, conversations, documents), 3.5 and 4.5, 6.1-6.6 (academic operations), 7.4-7.7 (enrolment, transfer, privacy), 9.1-9.7 (finance), 10.1-10.2 (messages), 11.4, 12.8, 13.5, 17.3-17.7 (workflow contracts) and the tertiary chapters 18-20 (course-session attendance) are the sources: 51 candidates (listed below), all `ACCEPTED` future specifications; canonical Blueprint approval still awaits the captured independent review. Several acceptance entries are Blueprint-derived and bound to requirements other than their natural chapter (for example `BP-BLUEPRINT-0518-R01/R02/R05/R06/R07` for course-session attendance); they are bound exactly as the graph assigns them.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0049` | 430-1722 | 2. Canonical Domain & Persistence Model > 2.4 Learner and core-school academic aggregates | `BP-BLUEPRINT-0049-001` | Learner data is purpose-partitioned and minimally disclosed. | ACCEPTED |
| `BP-CAND-0050` | 435-1515 | 2. Canonical Domain & Persistence Model > 2.4 Learner and core-school academic aggregates | `BP-ACADEMIC-CALENDAR-001` | Academic configuration and memberships preserve effective versions and capacity. | ACCEPTED |
| `BP-CAND-0051` | 442-446 | 2. Canonical Domain & Persistence Model > 2.4 Learner and core-school academic aggregates | `BP-ENROLMENT-CREATE-001` | Admission, enrolment and transfer cannot silently trigger sibling effects. | ACCEPTED |
| `BP-CAND-0052` | 447-450 | 2. Canonical Domain & Persistence Model > 2.4 Learner and core-school academic aggregates | `BP-INSTITUTION-MODEL-SEMANTICS-001` | Tertiary and TVET models retain their own semantics. | ACCEPTED |
| `BP-CAND-0053` | 453-458 | 2. Canonical Domain & Persistence Model > 2.5 Attendance aggregate | `BP-ATTENDANCE-SESSION-001` | Attendance sessions have exact identity and explicit marks. | ACCEPTED |
| `BP-CAND-0054` | 459-465 | 2. Canonical Domain & Persistence Model > 2.5 Attendance aggregate | `BP-ATTENDANCE-COMMIT-001` | Attendance commits cannot overwrite stale work or infer high-impact decisions. | ACCEPTED |
| `BP-CAND-0056` | 474-479 | 2. Canonical Domain & Persistence Model > 2.6 Assessment, grade and report-card aggregates | `BP-REPORT-CARD-ISSUE-001` | Issued report cards bind exact academic source versions. | ACCEPTED |
| `BP-CAND-0057` | 482-485 | 2. Canonical Domain & Persistence Model > 2.7 Exact-money finance aggregates | `BP-FEE-ITEM-001` | Financial lifecycle concepts remain separate exact-money records. | ACCEPTED |
| `BP-CAND-0059` | 496-500 | 2. Canonical Domain & Persistence Model > 2.8 Conversations, recipients and durable events | `BP-MESSAGE-DIRECT-001` | Messages have a bounded authorized audience and safe versioned content. | ACCEPTED |
| `BP-CAND-0060` | 501-506 | 2. Canonical Domain & Persistence Model > 2.8 Conversations, recipients and durable events | `BP-MESSAGE-DIRECT-001` | Availability, delivery and read receipts cannot be conflated. | ACCEPTED |
| `BP-CAND-0065` | 549-553 | 2. Canonical Domain & Persistence Model > 2.9 Files and generated documents | `BP-EXPORT-GENERATE-001` | Authoritative generated documents retain provenance and issuance lineage. | ACCEPTED |
| `BP-CAND-0087` | 738-743 | 3. Tenancy, Organization & Entitlement > 3.5 Organization changes and transfers > Client path | `BP-SCHOOL-CREATE-001` | School and assignment changes retain exact source/destination scope. | ACCEPTED |
| `BP-CAND-0130` | 1155-1161 | 4. Identity, Session & Capability Authorization > 4.5 Role, Relationship & Capability Model > Refresh, logout, | `BP-GUARDIAN-LINK-001` | Relationship and assignment authority cannot be widened by staff titles. | ACCEPTED |
| `BP-CAND-0173` | 1516-1521 | 6. Academic Operations > 6.1 Versioned academic configuration > Independent proof | `BP-ACADEMIC-CALENDAR-001` | Published academic configuration and schedules survive invalid edits. | ACCEPTED |
| `BP-CAND-0178` | 1557-1557 | 6. Academic Operations > 6.3 Grade lifecycle and separation of duties > Independent proof | `BP-ACADEMIC-ASSIGNMENT-001` | Teachers act only within current subject/cohort assignments. | ACCEPTED |
| `BP-CAND-0186` | 1586-1591 | 6. Academic Operations > 6.5 Attendance integration > Independent proof | `BP-ATTENDANCE-CAPTURE-001` | Attendance reports state factual completeness without high-impact inference. | ACCEPTED |
| `BP-CAND-0187` | 1594-1600 | 6. Academic Operations > 6.6 Report-card issuance > Independent proof | `BP-REPORT-CARD-ISSUE-001` | Report issuance freezes a complete authorized academic snapshot. | ACCEPTED |
| `BP-CAND-0188` | 1601-1607 | 6. Academic Operations > 6.6 Report-card issuance > Independent proof | `BP-REPORT-CARD-ISSUE-001` | Report delivery is independent of publication and respects current recipients. | ACCEPTED |
| `BP-CAND-0204` | 1725-1730 | 7. Learner Admission, Enrolment & Lifecycle > 7.4 Atomic enrolment > Independent proof | `BP-ENROLMENT-CREATE-001` | Enrolment creates one exact membership from current authorized prerequisites. | ACCEPTED |
| `BP-CAND-0205` | 1731-1736 | 7. Learner Admission, Enrolment & Lifecycle > 7.4 Atomic enrolment > Independent proof | `BP-ENROLMENT-CREATE-001` | Enrolment cannot trigger unrelated consent, access or payment. | ACCEPTED |
| `BP-CAND-0206` | 1739-1743 | 7. Learner Admission, Enrolment & Lifecycle > 7.5 Transfer > Independent proof | `BP-TRANSFER-INTERNAL-001` | Pending transfer does not grant destination learner access. | ACCEPTED |
| `BP-CAND-0208` | 1752-1756 | 7. Learner Admission, Enrolment & Lifecycle > 7.5 Transfer > Independent proof | `BP-TRANSFER-INTERNAL-001` | Transfer recovery preserves source history and new destination scope. | ACCEPTED |
| `BP-CAND-0215` | 1803-1811 | 7. Learner Admission, Enrolment & Lifecycle > 7.7 Privacy, files and acceptance evidence > Independent proof | `BP-APPLICATION-SUBMIT-001` | Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths. | ACCEPTED |
| `BP-CAND-0248` | 2031-2034 | 9. Finance & Payments > 9.1 Exact-money and ledger invariants > Independent proof | `BP-FIN-CORRECTION-001` | Financial facts remain attributable immutable or versioned events. | ACCEPTED |
| `BP-CAND-0249` | 2042-2044 | 9. Finance & Payments > 9.1 Exact-money and ledger invariants > Independent proof | `BP-STATEMENT-VIEW-001` | Balances expose complete as-of financial state including uncertainty. | ACCEPTED |
| `BP-CAND-0267` | 2121-2123 | 9. Finance & Payments > 9.4 Provider settlement > Independent proof | `BP-STATEMENT-VIEW-001` | Payment receipts and notifications reflect authoritative outcomes. | ACCEPTED |
| `BP-CAND-0269` | 2137-2150 | 9. Finance & Payments > 9.5 Allocation, adjustment and refund > Independent proof | `BP-PAYMENT-REFUND-001` | Each adjustment has distinct authority and conserves remaining value. | ACCEPTED |
| `BP-CAND-0274` | 2177-2183 | 9. Finance & Payments > 9.7 Statements, receipts and reporting > Independent proof | `BP-FIN-VIEW-001` | All finance presentations reconcile to one complete scoped cohort. | ACCEPTED |
| `BP-CAND-0282` | 2244-2250 | 10. Communication, Delivery & Moderation > 10.1 Conversation and content contract > Independent proof | `BP-MESSAGE-DIRECT-001` | Messages bind server-derived audience, content and purpose. | ACCEPTED |
| `BP-CAND-0283` | 2251-2256 | 10. Communication, Delivery & Moderation > 10.1 Conversation and content contract > Independent proof | `BP-MESSAGE-DIRECT-001` | Message editing and moderation preserve attributable content history. | ACCEPTED |
| `BP-CAND-0284` | 2257-2261 | 10. Communication, Delivery & Moderation > 10.1 Conversation and content contract > Independent proof | `BP-MESSAGE-DIRECT-001` | Conversation history is bounded by current relationship and purpose. | ACCEPTED |
| `BP-CAND-0285` | 2264-2270 | 10. Communication, Delivery & Moderation > 10.2 Audience and recipient materialization > Independent proof | `BP-ANNOUNCEMENT-001` | Audience snapshots create exact per-recipient channel operations. | ACCEPTED |
| `BP-CAND-0316` | 2467-2494 | 11. Offline & Degraded Operation > 11.4 Conflict and reconciliation semantics > Independent proof | `BP-ATTENDANCE-CAPTURE-001` | Offline attendance preserves a complete unmarked roster intent. | ACCEPTED |
| `BP-CAND-0318` | 2476-2497 | 11. Offline & Degraded Operation > 11.4 Conflict and reconciliation semantics > Independent proof | `BP-MESSAGE-DIRECT-001` | Offline messaging is a stable append intent with honest delivery status. | ACCEPTED |
| `BP-CAND-0351` | 2732-2738 | 12. African Market, Country & Institution Profiles > 12.8 Curriculum, assessment and institutional diversity > | `BP-ACADEMIC-LEVEL-001` | Curriculum and institution schemas are versioned variants rather than universal defaults. | ACCEPTED |
| `BP-CAND-0366` | 2880-2901 | 13. UI/UX & Service Design > 13.5 Attendance candidate reference interaction > Independent proof | `BP-ATTENDANCE-CAPTURE-001` | Attendance interaction preserves deliberate marks, scope and aggregate commitment. | ACCEPTED |
| `BP-CAND-0470` | 3804-3808 | 17. Workflow & State-Machine Contract > 17.3 Admission, enrollment, transfer and progression > Independent pro | `BP-APPLICATION-SUBMIT-001` | Separate application, assessment, offer and enrollment with human decisions and appeal. | ACCEPTED |
| `BP-CAND-0471` | 3809-3815 | 17. Workflow & State-Machine Contract > 17.3 Admission, enrollment, transfer and progression > Independent pro | `BP-ENROLMENT-CREATE-001` | Separate scoped enrollment, transfer and human-authorized academic progression. | ACCEPTED |
| `BP-CAND-0473` | 3822-3833 | 17. Workflow & State-Machine Contract > 17.4 Attendance aggregate > Independent proof | `BP-ATTENDANCE-SESSION-001` | Commit attendance from deliberately marked versioned rosters with explicit correction and offline conflict. | ACCEPTED |
| `BP-CAND-0475` | 3842-3848 | 17. Workflow & State-Machine Contract > 17.5 Grades and report cards > Independent proof | `BP-REPORT-CARD-ISSUE-001` | Issue complete frozen report-card cohorts and supersede corrected documents without overwriting issues. | ACCEPTED |
| `BP-CAND-0478` | 3864-3869 | 17. Workflow & State-Machine Contract > 17.7 Durable messaging > Independent proof | `BP-MESSAGE-DIRECT-001` | Commit messages and derived audiences before independently authorized per-recipient dispatch. | ACCEPTED |
| `BP-CAND-0501` | 4242-4254 | 18. Tertiary Education Institution Models > 18.6 Mixed Institution Networks > Use Case: Education Group with M | `BP-BLUEPRINT-0501-001` | Authorize network reporting, identity assignments, transfer, communication and merchant ownership separately. | ACCEPTED |
| `BP-CAND-0518` | 4489-4500 | 19. Course Registration & Management > 19.5 Tertiary Attendance Management > Lecture Hall Management | `BP-ATTENDANCE-POLICY-001` | Reuse attendance operation identities while preserving course-specific capture and decision criteria. | ACCEPTED |
| `BP-CAND-0524` | 4576-4586 | 19. Course Registration & Management > 19.5 Tertiary Attendance Management > Attendance Workflows | `BP-ATTENDANCE-CAPTURE-001` | Commit complete authorized course rosters with bounded native offline custody and replay. | ACCEPTED |
| `BP-CAND-0529` | 4622-4626 | 19. Course Registration & Management > 19.5 Tertiary Attendance Management > Attendance Percentage Calculation | `BP-ATTENDANCE-POLICY-001` | Compute attendance from exact policy-defined numerator, denominator and source versions. | ACCEPTED |
| `BP-CAND-0534` | 4667-4673 | 19. Course Registration & Management > 19.5 Tertiary Attendance Management > Candidate Attendance Projections | `BP-ATTENDANCE-PROJECTION-001` | Label attendance report source, completeness, suppression and separately authorized exports. | ACCEPTED |
| `BP-CAND-0535` | 4676-4680 | 19. Course Registration & Management > 19.5 Tertiary Attendance Management > Candidate Attendance Projections | `BP-ATTENDANCE-PROJECTION-001` | Provide the learner's authorized course attendance projection with exact denominator and history. | ACCEPTED |
| `BP-CAND-0536` | 4683-4688 | 19. Course Registration & Management > 19.5 Tertiary Attendance Management > Candidate Attendance Projections | `BP-ATTENDANCE-PROJECTION-001` | Provide lecturer registers and advisory projections without unsupported risk inference. | ACCEPTED |
| `BP-CAND-0537` | 4691-4695 | 19. Course Registration & Management > 19.5 Tertiary Attendance Management > Candidate Attendance Projections | `BP-ATTENDANCE-PROJECTION-001` | Provide suppressed institution attendance aggregates without cross-school disclosure. | ACCEPTED |
| `BP-CAND-0545` | 4762-4770 | 20. Student Academic Lifecycle (Tertiary) > 20.1 Admission & Program Enrollment > Acceptance and recovery boun | `BP-APPLICATION-SUBMIT-001` | Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps. | ACCEPTED |
| `BP-CAND-0546` | 4775-4791 | 20. Student Academic Lifecycle (Tertiary) > 20.1 Admission & Program Enrollment > Application Process | `BP-BLUEPRINT-0546-001` | Provide auditable admission review and human decisions over exact qualification and programme evidence. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | CLAUDE.md surface table: daily attendance is a native-app workflow | Owner decision OWNER-UX-001-Q2 and LB-06-F16: attendance runs in the portal, online-only, for this cohort; FIRST_SCHOOL_PORTAL_V1 section 4 | Interim portal exception for the first cohort; native stays the target surface; offline scenarios are specified and proved on fixtures | Resolved (OWNER-UX-001-Q2, LB-06-F16) |
| C2 | `BP-ATTENDANCE-COMMIT-001` text mentions offline replay (0473, 0524-R02) | Profile: commit is "online retries only"; offline rows disabled; PWA off; native not in profile | Offline cases remain acceptance for a later native profile; V1 proves online retry with the same `intent_id` | Resolved (profile row 26, LB-18) |
| C3 | Flutter `apps/flutter/lib/features/attendance/screens/attendance_list_screen.dart` line 17 cites "All present by default, tap absentees" as UX_SPEC.md section 3.1 | UX_SPEC.md (lines ~109-112) and LB-07-ATTENDANCE: no default-present; every learner starts UNMARKED; bulk present only if approved and deliberate; portal `MarkAttendance.tsx` and `attendance-marking-guard.ts` already use UNMARKED vocabulary | The comment is stale; D3/D4 audit the Flutter marking flow and remove any default-present behavior; metric `attendance_unmarked_default_total` must be 0 | OPEN until the native attendance audit completes (decision LB-07-ATTENDANCE) |
| C4 | Profile section 9 spec gap: no atomic row creates a learner outside the admissions chain | `BP-ENROLMENT-CREATE-001` requires an "authorized prerequisite" | Prerequisite is an accepted offer or the onboarding row (F-01 Path 1); decided by the independent reviewer | OPEN (LB-05 / J-C25 learner-batch ruling) |
| C5 | `BP-MESSAGE-*` requirements | LB-07-COMMS: messaging, announcements, events and push stay disabled in V1; no guardian logins | Spec complete; disabled in V1 | Resolved (LB-07-COMMS) |
| C6 | `BP-REPORT-CARD-ISSUE/REISSUE-001` | Profile 3B: disabled unless a term ends inside the observation window; OWNER-EXPORT-001 | Specified; enablement is an owner decision | Resolved (profile 3B); enablement OPEN (OWNER-EXPORT-001) |
| C7 | `BP-TRANSFER-INTERNAL-001`, `BP-DEBT-WRITEOFF-001` | Profile 3C: disabled (single standalone school; no refunds or aid in V1) | Specified; disabled | Resolved (profile 3C, LB-04) |
| C8 | BLUEPRINT.md shows CBC, KCSE, WAEC and term examples | Examples are not defaults (BLUEPRINT.md 12; `BP-BLUEPRINT-0351-R03`) | Calendars and curricula are explicitly selected and independently admitted per institution | Resolved |
| C9 | Statement/receipt text (0267-R01) mentions success redirect and provider acceptance | V1 has no payment provider (profile section 8); manual cash/bank recording only | Receipt rules still apply to manual settlement records; provider paths disabled | Resolved (profile section 8) |
| C10 | Declared write paths are `backend/src/common/**` only | Domain modules own these records | Domain journey tests are `new_paths`; catalogue boundary amendment | ADDRESSED IN CANDIDATE (candidate catalogue rebind on `feature/catalogue-rebind-2026-10-09`, effective only once installed with graph package 1d: the domain `*.record-boundary.spec.ts` files are D4 write paths, and because D4 names the native roster-conflict Dart case the backend-only recipe cannot execute, D4 is declared `CANONICAL-MULTISURFACE-V1` and owns that test and its `apps/flutter/lib` subject; owner: engineering lead) |
| C11 | AC `BP-BLUEPRINT-0316-R03`, `0366-R03/R04` and `0186-R03` and FR-007: "bulk present requires deliberate confirmation / approved review" | LB-07-ATTENDANCE (decided 2026-10-07): no "mark all present" and no default-present in this release; FR-012 | Bulk present is the optional `BP-ATTENDANCE-BULK-001` operation (profile list B, recommended Disabled; FR-011 optional bulk) and does not exist in FIRST_SCHOOL_PORTAL_V1: the V1 proof is its absence (every learner starts UNMARKED, deliberate per-learner marking) and the conditional proof (any later approved bulk operation needs deliberate confirmation) is a fixture, not an enabled behaviour | Resolved (LB-07-ATTENDANCE); later-profile enablement OPEN (school policy sign-off) |

---

## Acceptance Criteria (Gherkin)

### US-31.1 — Academic structure versions are exact and never rewrite history

#### Scenario: BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every

*   **Given** a teacher with a subject/cohort/period assignment that may overlap, expire or be removed
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an overlap, a stale employment, a scope change, a removal and a concurrent assignment occur
*   **Then** every dependent write is revalidated against the current assignment
*   **And** prior work is not rewritten
*   **And** the outcome is recorded against `BP-ACADEMIC-ASSIGNMENT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use

*   **Given** a teacher with a subject/cohort/period assignment that may overlap, expire or be removed
*   **And** a cohort with exactly one remaining seat, two pending enrolment requests and a superseding configuration version ready to apply
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** two enrolments race for the one remaining seat while the calendar, cohort or assignment configuration that they use is superseded
*   **Then** at most one reservation succeeds
*   **And** existing memberships keep their historical labels and period versions
*   **And** the superseding version applies only to new work
*   **And** the outcome is recorded against `BP-BLUEPRINT-0050-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority

*   **Given** a teacher with a subject/cohort/period assignment that may overlap, expire or be removed
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner or staff assignment is moved across leaf schools by an actor holding only source-school authority, and a school is renamed or archived
*   **Then** the move is refused
*   **And** rename or archive preserves the paired identity and all historical references
*   **And** the outcome is recorded against `BP-BLUEPRINT-0087-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry

*   **Given** a teacher with a subject/cohort/period assignment that may overlap, expire or be removed
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a payer requests pickup or clinical data, and a teacher acts after their assignment expired
*   **Then** both are denied
*   **And** support access needs its own time-bound approval and raises an alert
*   **And** the outcome is recorded against `BP-BLUEPRINT-0130-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save

*   **Given** a teacher with a subject/cohort/period assignment that may overlap, expire or be removed
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a subject assignment is removed or expires just before a grade save by the same teacher in the same tenant
*   **Then** the grade save is denied even though the role and tenant still match
*   **And** the outcome is recorded against `BP-BLUEPRINT-0178-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one

*   **Given** a school calendar with a published version, in-use memberships and an editor with the calendar capability
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** overlapping terms, an invalid local date, a concurrent edit, a published dependency and a rollback are each exercised
*   **Then** exactly one authoritative calendar version remains
*   **And** prior versions and their history are retained
*   **And** a published dependency prevents a destructive change
*   **And** the outcome is recorded against `BP-ACADEMIC-CALENDAR-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use

*   **Given** a school calendar with a published version, in-use memberships and an editor with the calendar capability
*   **And** a cohort with exactly one remaining seat, two pending enrolment requests and a superseding configuration version ready to apply
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** two enrolments race for the one remaining seat while the calendar, cohort or assignment configuration that they use is superseded
*   **Then** at most one reservation succeeds
*   **And** existing memberships keep their historical labels and period versions
*   **And** the superseding version applies only to new work
*   **And** the outcome is recorded against `BP-BLUEPRINT-0050-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule

*   **Given** a school calendar with a published version, in-use memberships and an editor with the calendar capability
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a draft contains overlapping terms, an impossible local time, a cross-school room and concurrent schedule collisions
*   **Then** the published version is preserved
*   **And** the draft errors are exposed to the editor
*   **And** publication requires a deliberate, validated action
*   **And** the outcome is recorded against `BP-BLUEPRINT-0173-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution

*   **Given** CBC, KCSE, WAEC and term-structure examples exist in the documentation
*   **When** an unrelated tertiary or TVET institution is configured
*   **Then** none of those examples configures it
*   **And** each schema/version and accreditor contract must be explicitly selected and independently admitted
*   **And** the outcome is recorded against `BP-BLUEPRINT-0351-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid

*   **Given** an academic period, grade levels and cohorts with limited capacity, in two sibling schools
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** period, level, capacity, sibling-school and concurrent-change cases are submitted for a class/cohort
*   **Then** no invalid or cross-scope cohort is created
*   **And** a concurrent change resolves to one versioned outcome
*   **And** the outcome is recorded against `BP-ACADEMIC-COHORT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use

*   **Given** an academic period, grade levels and cohorts with limited capacity, in two sibling schools
*   **And** a cohort with exactly one remaining seat, two pending enrolment requests and a superseding configuration version ready to apply
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** two enrolments race for the one remaining seat while the calendar, cohort or assignment configuration that they use is superseded
*   **Then** at most one reservation succeeds
*   **And** existing memberships keep their historical labels and period versions
*   **And** the superseding version applies only to new work
*   **And** the outcome is recorded against `BP-BLUEPRINT-0050-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity

*   **Given** an authorized school editor and an existing in-use room definition
*   **When** the editor records one resource identity and version with capacity, availability/calendar and accessibility/safety attributes, including wrong-school references, invalid values, stale edits and a retry after response loss
*   **Then** wrong-school references, invalid declared values and stale concurrent edits refuse
*   **And** the retry returns the same version
*   **And** an in-use change preserves historical timetable and booking references and reports invalidated future bookings for explicit revalidation
*   **And** creating the definition never books a slot, grants access or certifies physical safety
*   **And** an unverified or expired safety assertion stays labelled as such and cannot satisfy the separate booking/publication safety gate
*   **And** the outcome is recorded against `BP-ACADEMIC-RESOURCE-VERSION-AC-001` and its evidence appears in the Test Coverage Map

---

### US-31.2 — Attendance sessions are configured, distinct and complete before commit

#### Scenario: BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment

*   **Given** a loaded roster, a configured session and an attendance-commit intent from the portal or a native device
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner is unmarked, added or removed, a concurrent edit or stale policy or assignment occurs, transport attempts duplicate under distinct `request_id` values, the response is lost, the process restarts and an offline replay arrives
*   **Then** all of them target the same aggregate
*   **And** they atomically commit the same sole server-issued `effect_id`, or conflict, or reject, or remain reconcilably indeterminate
*   **And** no mark is missing or fabricated and no extra effect occurs
*   **And** the outcome is recorded against `BP-ATTENDANCE-COMMIT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change

*   **Given** a loaded roster, a configured session and an attendance-commit intent from the portal or a native device
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an offline aggregate is replayed after a roster change, a correction is made, and the percentage is displayed
*   **Then** the intent is preserved as a conflict
*   **And** the correction appends history
*   **And** the percentage exposes its denominator
*   **And** no risk or conduct output is created
*   **And** the outcome is recorded against `BP-BLUEPRINT-0054-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit

*   **Given** a loaded roster, a configured session and an attendance-commit intent from the portal or a native device
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a stale roster submission arrives after another teacher's commit, and bulk present is requested
*   **Then** the stale submission cannot overwrite the other commit
*   **And** default learners stay unmarked
*   **And** bulk present requires deliberate confirmation
*   **And** both versions remain recoverable
*   **And** the outcome is recorded against `BP-BLUEPRINT-0316-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark

*   **Given** a loaded roster, a configured session and an attendance-commit intent from the portal or a native device
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an authorized teacher is walked through a changed roster, unmarked defaults, a confirmed bulk mark, a device-only save, a conflict and a reasoned correction
*   **Then** each step behaves as specified in order
*   **And** selecting absent creates no unapproved guardian message
*   **And** the outcome is recorded against `BP-BLUEPRINT-0366-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks

*   **Given** a roster loaded on a device and enrolment changed elsewhere
*   **When** the offline marks are replayed
*   **Then** a typed roster conflict is returned
*   **And** another teacher's correction is not overwritten
*   **And** missing learners are never defaulted to present
*   **And** the outcome is recorded against `BP-BLUEPRINT-0473-R04-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session

*   **Given** existing attendance capture/commit identifiers are reused for a course session
*   **When** extra course-enrolment, evidence-source and eligibility criteria are evaluated, and the separate course eligibility, warning or disclosure mapping is removed while the attendance capture/commit mappings are kept
*   **Then** reuse of the identifiers is not treated as approval
*   **And** the candidate cannot claim coverage for the removed outcome
*   **And** each reused attendance operation keeps its own distinct criterion and its own current course-enrolment and evidence-source checks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0518-R05-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit

*   **Given** a native course-capture queue with a preload/queue bound and custody rule
*   **When** the acknowledgement of an offline aggregate commit is lost; storage is exhausted; a schema or key migration is interrupted; the relationship is revoked; the principal or tenant is switched; the device is lost before sync
*   **Then** one complete roster intent is reconciled with the current assignment and conflicts are preserved instead of replaying arbitrary HTTP
*   **And** a missing preload/queue bound or custody rule refuses before any saved/available UI
*   **And** permitted intent is retained or an explicit lock, repair or loss state is shown
*   **And** another principal's data is never shown and no server commit is invented
*   **And** the outcome is recorded against `BP-BLUEPRINT-0524-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior

*   **Given** a school with a published attendance policy version and in-use aggregates
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a duplicate or reserved `configured_session_id`, an invalid status or transition, a default-present setting, an in-use version change and a rollback are attempted
*   **Then** prior aggregate interpretation is preserved
*   **And** disabled bulk and status operations stay absent from the interface and the API
*   **And** the outcome is recorded against `BP-ATTENDANCE-POLICY-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each

*   **Given** a school with a published attendance policy version and in-use aggregates
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** two configured sessions are opened for one cohort and day and each is retried
*   **Then** the two sessions remain distinct
*   **And** roster learners initialize UNMARKED
*   **And** each session retains its roster and policy versions
*   **And** the outcome is recorded against `BP-BLUEPRINT-0053-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session

*   **Given** existing attendance capture/commit identifiers are reused for a course session
*   **When** extra course-enrolment, evidence-source and eligibility criteria are evaluated, and the separate course eligibility, warning or disclosure mapping is removed while the attendance capture/commit mappings are kept
*   **Then** reuse of the identifiers is not treated as approval
*   **And** the candidate cannot claim coverage for the removed outcome
*   **And** each reused attendance operation keeps its own distinct criterion and its own current course-enrolment and evidence-source checks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0518-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction

*   **Given** a school with a published attendance policy version and in-use aggregates
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a view has zero scheduled sessions and a cancelled or excused session correction, and another is calculated under weighted-credit or accommodation rules while a schedule or registration version changes
*   **Then** an explicit denominator and completeness state is returned instead of division by zero or a misleading 100 percent
*   **And** the result binds one coherent version set and a named numerator and denominator
*   **And** stale inputs return a conflict or incomplete state rather than a default attended/total calculation
*   **And** the outcome is recorded against `BP-BLUEPRINT-0529-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct

*   **Given** a cohort with two configured sessions on one date, a teacher assignment and a school timezone
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** two same-day sessions, a wrong session, date or timezone, a removed assignment, a duplicate open and a stale roster are exercised
*   **Then** the two same-day sessions remain distinct
*   **And** no case can select or overwrite another aggregate
*   **And** the outcome is recorded against `BP-ATTENDANCE-SESSION-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each

*   **Given** a cohort with two configured sessions on one date, a teacher assignment and a school timezone
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** two configured sessions are opened for one cohort and day and each is retried
*   **Then** the two sessions remain distinct
*   **And** roster learners initialize UNMARKED
*   **And** each session retains its roster and policy versions
*   **And** the outcome is recorded against `BP-BLUEPRINT-0053-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks

*   **Given** a roster loaded on a device and enrolment changed elsewhere
*   **When** the offline marks are replayed
*   **Then** a typed roster conflict is returned
*   **And** another teacher's correction is not overwritten
*   **And** missing learners are never defaulted to present
*   **And** the outcome is recorded against `BP-BLUEPRINT-0473-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session

*   **Given** existing attendance capture/commit identifiers are reused for a course session
*   **When** extra course-enrolment, evidence-source and eligibility criteria are evaluated, and the separate course eligibility, warning or disclosure mapping is removed while the attendance capture/commit mappings are kept
*   **Then** reuse of the identifiers is not treated as approval
*   **And** the candidate cannot claim coverage for the removed outcome
*   **And** each reused attendance operation keeps its own distinct criterion and its own current course-enrolment and evidence-source checks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0518-R02-AC-001` and its evidence appears in the Test Coverage Map

---

### US-31.3 — Attendance corrections append; projections show their denominator

#### Scenario: BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable

*   **Given** a committed attendance aggregate and a teacher or head of department with correction authority
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a correction is attempted with a stale or concurrent version, with removed authority, with notice/appeal, and after a lost response
*   **Then** prior version and provenance remain immutable
*   **And** one correction outcome results
*   **And** there is no timed undo and no in-place overwrite
*   **And** the outcome is recorded against `BP-ATTENDANCE-CORRECT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change

*   **Given** a committed attendance aggregate and a teacher or head of department with correction authority
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an offline aggregate is replayed after a roster change, a correction is made, and the percentage is displayed
*   **Then** the intent is preserved as a conflict
*   **And** the correction appends history
*   **And** the percentage exposes its denominator
*   **And** no risk or conduct output is created
*   **And** the outcome is recorded against `BP-BLUEPRINT-0054-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark

*   **Given** a committed attendance aggregate and a teacher or head of department with correction authority
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an authorized teacher is walked through a changed roster, unmarked defaults, a confirmed bulk mark, a device-only save, a conflict and a reasoned correction
*   **Then** each step behaves as specified in order
*   **And** selecting absent creates no unapproved guardian message
*   **And** the outcome is recorded against `BP-BLUEPRINT-0366-R04-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks

*   **Given** a roster loaded on a device and enrolment changed elsewhere
*   **When** the offline marks are replayed
*   **Then** a typed roster conflict is returned
*   **And** another teacher's correction is not overwritten
*   **And** missing learners are never defaulted to present
*   **And** the outcome is recorded against `BP-BLUEPRINT-0473-R05-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session

*   **Given** existing attendance capture/commit identifiers are reused for a course session
*   **When** extra course-enrolment, evidence-source and eligibility criteria are evaluated, and the separate course eligibility, warning or disclosure mapping is removed while the attendance capture/commit mappings are kept
*   **Then** reuse of the identifiers is not treated as approval
*   **And** the candidate cannot claim coverage for the removed outcome
*   **And** each reused attendance operation keeps its own distinct criterion and its own current course-enrolment and evidence-source checks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0518-R06-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** session aggregation, unmarked or excused treatment, a changed policy and incomplete data are projected
*   **Then** each is labeled in the view
*   **And** no automatic truancy, conduct, risk or progression decision is created
*   **And** the outcome is recorded against `BP-ATTENDANCE-PROJECTION-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an offline aggregate is replayed after a roster change, a correction is made, and the percentage is displayed
*   **Then** the intent is preserved as a conflict
*   **And** the correction appends history
*   **And** the percentage exposes its denominator
*   **And** no risk or conduct output is created
*   **And** the outcome is recorded against `BP-BLUEPRINT-0054-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a mark is left UNMARKED and the projection is computed under a named denominator and exclusions, and bulk present is attempted
*   **Then** UNMARKED cannot count as absence or trigger risk or promotion
*   **And** bulk present needs deliberate approved review
*   **And** the outcome is recorded against `BP-BLUEPRINT-0186-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session

*   **Given** existing attendance capture/commit identifiers are reused for a course session
*   **When** extra course-enrolment, evidence-source and eligibility criteria are evaluated, and the separate course eligibility, warning or disclosure mapping is removed while the attendance capture/commit mappings are kept
*   **Then** reuse of the identifiers is not treated as approval
*   **And** the candidate cannot claim coverage for the removed outcome
*   **And** each reused attendance operation keeps its own distinct criterion and its own current course-enrolment and evidence-source checks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0518-R07-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a view has zero scheduled sessions and a cancelled or excused session correction, and another is calculated under weighted-credit or accommodation rules while a schedule or registration version changes
*   **Then** an explicit denominator and completeness state is returned instead of division by zero or a misleading 100 percent
*   **And** the result binds one coherent version set and a named numerator and denominator
*   **And** stale inputs return a conflict or incomplete state rather than a default attended/total calculation
*   **And** the outcome is recorded against `BP-BLUEPRINT-0529-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a partial or stale attendance page is exported, and an export is generated from one authorized as-of cohort
*   **Then** the operation cannot label the partial export a complete register
*   **And** generation uses exact denominator and source versions, approved suppression, redaction, audit and size bounds
*   **And** partial or substituted input cannot produce a complete artifact
*   **And** retrieval independently checks the current caller, purpose and object grant and the approved expiry or proxy boundary, without claiming recall of disclosed bytes
*   **And** the outcome is recorded against `BP-BLUEPRINT-0534-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a user views another learner's course percentages and historical rows, and the authorized learner views their own, with the warning-display capability on and off
*   **Then** the other learner's data is denied
*   **And** the authorized learner sees the exact denominator, source version and truthful incompleteness
*   **And** with the capability approved, the exact current reasoned warning is shown; a percentage alone cannot create it
*   **And** with the capability disabled no warning claim is shown while the authorized projection remains
*   **And** the outcome is recorded against `BP-BLUEPRINT-0535-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a lecturer register and advisory cases are requested, and course statistics and a register export are produced
*   **Then** only assigned rosters are returned and no authoritative at-risk label is inferred from incomplete data
*   **And** statistics and the export come from the same scoped source and denominator version
*   **And** unauthorized scope, missing pages or a changed source refuse or label the projection incomplete
*   **And** export generation and later retrieval each require their separate capability
*   **And** the outcome is recorded against `BP-BLUEPRINT-0536-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school

*   **Given** committed attendance aggregates, a policy version and an authorized viewer, instructor or learner
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** institution attendance is filtered to a small identifiable cohort or another school, and course-level and cross-semester trends are produced
*   **Then** suppression and scope are consistent across counts, charts and exports
*   **And** trends use approved cohorts, as-of versions and denominators
*   **And** source gaps remain explicit and another school's data cannot enter the trend
*   **And** the outcome is recorded against `BP-BLUEPRINT-0537-AC-001` and its evidence appears in the Test Coverage Map

---

### US-31.4 — Enrolment and internal transfer create exact memberships without side effects

#### Scenario: BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion

*   **Given** an accepted offer or an authorized existing-roster prerequisite, one remaining seat and a cohort in a period
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a concurrent or replayed enrolment, a capacity or period change, a cross-school cohort and a partial conversion occur
*   **Then** one membership results or a typed refusal is returned
*   **And** no orphan record is left behind
*   **And** the outcome is recorded against `BP-ENROLMENT-CREATE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer

*   **Given** an accepted offer or an authorized existing-roster prerequisite, one remaining seat and a cohort in a period
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner is enrolled from an accepted offer, and later transferred
*   **Then** no guardian grant, invoice or future promotion appears
*   **And** the transfer retains source history without copying the full profile
*   **And** the outcome is recorded against `BP-BLUEPRINT-0051-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort

*   **Given** an accepted offer or an authorized existing-roster prerequisite, one remaining seat and a cohort in a period
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** enrolment races for the final seat while the offer, period or cohort changes
*   **Then** one membership is created or a typed refusal is returned
*   **And** no orphan learner and no cross-school reference exist
*   **And** the outcome is recorded against `BP-BLUEPRINT-0204-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement

*   **Given** an accepted offer or an authorized existing-roster prerequisite, one remaining seat and a cohort in a period
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an enrolment succeeds, and a duplicate or lost-response retry follows
*   **Then** no guardian or payer grant, invoice, transport/boarding/activity placement, school email or marketing consent is emitted
*   **And** the retry cannot repeat the conversion
*   **And** the outcome is recorded against `BP-BLUEPRINT-0205-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race

*   **Given** an accepted offer or an authorized existing-roster prerequisite, one remaining seat and a cohort in a period
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** duplicate contacts, a conflicted reviewer, a revoked relation, a capacity race, an ambiguous payment and an interrupted transfer or batch are constructed
*   **Then** each atomic row has explicit applicability and evidence
*   **And** no row is marked blanket not-applicable
*   **And** the outcome is recorded against `BP-BLUEPRINT-0215-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score

*   **Given** an accepted offer or an authorized existing-roster prerequisite, one remaining seat and a cohort in a period
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an application is moved directly from submitted to enrolled using an opaque score
*   **Then** the move is refused
*   **And** the separate human decision, offer and capacity/acceptance transitions are required
*   **And** the outcome is recorded against `BP-BLUEPRINT-0470-R04-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist

*   **Given** a learner with debt and conduct records
*   **When** the learner is transferred
*   **Then** protected history is retained
*   **And** no ambient source-school authority is copied
*   **And** no payer or guardian grants are linked automatically
*   **And** the outcome is recorded against `BP-BLUEPRINT-0471-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications

*   **Given** an accepted offer or an authorized existing-roster prerequisite, one remaining seat and a cohort in a period
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** school admission endpoints are reused for tertiary applications
*   **Then** inquiry, equivalency and waitlist requirements remain open until their own exact criteria are supplied
*   **And** the outcome is recorded against `BP-BLUEPRINT-0545-R04-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover

*   **Given** a learner in a source leaf school, an authorized destination leaf school and distinct source and destination approvers
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** independent source and destination authority, minimum disclosure, response loss, partial handover, revocation and rollback or forward recovery are exercised
*   **Then** source and destination decisions stay distinct
*   **And** only the approved packet is disclosed
*   **And** no case grants both schools unintended scope
*   **And** the outcome is recorded against `BP-TRANSFER-INTERNAL-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer

*   **Given** a learner in a source leaf school, an authorized destination leaf school and distinct source and destination approvers
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner is enrolled from an accepted offer, and later transferred
*   **Then** no guardian grant, invoice or future promotion appears
*   **And** the transfer retains source history without copying the full profile
*   **And** the outcome is recorded against `BP-BLUEPRINT-0051-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority

*   **Given** a learner in a source leaf school, an authorized destination leaf school and distinct source and destination approvers
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner is moved across leaf schools with only source authority, and a school is renamed or archived
*   **Then** the transfer is refused
*   **And** rename or archive preserves the paired identity and historical references
*   **And** the outcome is recorded against `BP-BLUEPRINT-0087-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover

*   **Given** a learner in a source leaf school, an authorized destination leaf school and distinct source and destination approvers
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a transfer request is opened and the destination school queries before the authorized handover
*   **Then** only the approved packet is revealed, not the full learner history
*   **And** the source and destination decisions remain distinct
*   **And** the outcome is recorded against `BP-BLUEPRINT-0206-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry

*   **Given** a learner in a source leaf school, an authorized destination leaf school and distinct source and destination approvers
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** the handover response is lost, consent or authority is revoked, and the handover is retried
*   **Then** the same transition is reconciled
*   **And** the full profile is not copied, source relationships are not reused, and source history is not overwritten
*   **And** the outcome is recorded against `BP-BLUEPRINT-0208-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist

*   **Given** a learner with debt and conduct records
*   **When** the internal transfer completes
*   **Then** protected history is retained without copying ambient source-school authority
*   **And** no payer or guardian grants are linked automatically
*   **And** the outcome is recorded against `BP-BLUEPRINT-0471-R02-AC-001` and its evidence appears in the Test Coverage Map

---

### US-31.5 — Learner data is partitioned by purpose and institution semantics are respected

#### Scenario: BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct

*   **Given** a user authorized for attendance only
*   **When** the user requests a learner projection, and a demographics correction is made after a document was issued
*   **Then** the response contains no clinical, conduct, finance or accommodation payload
*   **And** correcting demographics cannot rewrite issued history
*   **And** the outcome is recorded against `BP-BLUEPRINT-0049-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into

*   **Given** a school profile that supports class memberships only
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a programme, module or credit registration or a competency evidence request is submitted as if it were a school class membership
*   **Then** it cannot be coerced into a class membership
*   **And** the unsupported type yields an explicit unavailable outcome pending its own schema and acceptance
*   **And** the outcome is recorded against `BP-INSTITUTION-MODEL-SEMANTICS-AC-001` and its evidence appears in the Test Coverage Map

---

### US-31.6 — Messages go to a server-derived current audience and keep delivery states distinct

#### Scenario: BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure

*   **Given** a class message audience derived by the server from current assignments and guardian relationships
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a stale roster or assignment, a sibling class, a guardian/learner relationship and a partial audience failure occur
*   **Then** per-recipient authorization and outcome are preserved
*   **And** the outcome is recorded against `BP-MESSAGE-CLASS-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch

*   **Given** a class message audience derived by the server from current assignments and guardian relationships
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner relationship changes after the audience snapshot but before dispatch
*   **Then** recipient and channel authority are revalidated
*   **And** no former recipient sees content
*   **And** files require accepted object ids
*   **And** the outcome is recorded against `BP-BLUEPRINT-0059-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience

*   **Given** a class message audience derived by the server from current assignments and guardian relationships
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a caller supplies a parent list, an uploaded recipient role or a priority flag
*   **Then** the audience is not expanded and no emergency authority is gained
*   **And** a class message binds the current resource and accepted file identities
*   **And** the outcome is recorded against `BP-BLUEPRINT-0282-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients

*   **Given** a class message audience derived by the server from current assignments and guardian relationships
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an audience is partially materialized and dispatch is duplicated
*   **Then** estimates, exclusions and committed recipients are distinguished
*   **And** the duplicate dispatch resumes the same recipient/channel operation
*   **And** a CSV count is not trusted
*   **And** the outcome is recorded against `BP-BLUEPRINT-0285-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch

*   **Given** a class message audience derived by the server from current assignments and guardian relationships
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** the process crashes after message acceptance and before provider dispatch
*   **Then** the durable audience and recipient records survive
*   **And** provider and read states remain distinct
*   **And** the outcome is recorded against `BP-BLUEPRINT-0478-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send

*   **Given** two parties in a direct conversation whose relationship may be revoked or blocked
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an unrelated relationship, a blocked or revoked participant, a duplicate or lost send, unsafe content and an attachment failure occur
*   **Then** nothing is disclosed to an unauthorized party
*   **And** nothing is duplicated
*   **And** no delivery is fabricated
*   **And** the outcome is recorded against `BP-MESSAGE-DIRECT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch

*   **Given** two parties in a direct conversation whose relationship may be revoked or blocked
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner relationship changes after the audience snapshot but before dispatch
*   **Then** recipient and channel authority are revalidated
*   **And** no former recipient sees content
*   **And** files require accepted object ids
*   **And** the outcome is recorded against `BP-BLUEPRINT-0059-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience

*   **Given** two parties in a direct conversation whose relationship may be revoked or blocked
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a caller supplies a parent list, an uploaded recipient role or a priority flag
*   **Then** the audience is not expanded and no emergency authority is gained
*   **And** a class message binds the current resource and accepted file identities
*   **And** the outcome is recorded against `BP-BLUEPRINT-0282-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload

*   **Given** two parties in a direct conversation whose relationship may be revoked or blocked
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a guardian relationship is revoked or a participant is blocked, and search and historical conversation reload run
*   **Then** only currently allowed data is returned
*   **And** no hit count leaks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0284-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection

*   **Given** two parties in a direct conversation whose relationship may be revoked or blocked
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** the app restarts and replays one local message
*   **Then** one accepted append or a visible rejection results
*   **And** local save never displays provider delivery or authenticated read
*   **And** the outcome is recorded against `BP-BLUEPRINT-0318-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch

*   **Given** two parties in a direct conversation whose relationship may be revoked or blocked
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** the process crashes after message acceptance and before provider dispatch
*   **Then** the durable audience and recipient records survive
*   **And** provider and read states remain distinct
*   **And** the outcome is recorded against `BP-BLUEPRINT-0478-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility

*   **Given** an explicitly managed group with changing membership
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** membership at send, read and effect time, participant changes, history visibility, a concurrent send and a removal are exercised
*   **Then** each is explicit and school/tenant scoped
*   **And** the outcome is recorded against `BP-MESSAGE-GROUP-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch

*   **Given** an explicitly managed group with changing membership
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a learner relationship changes after the audience snapshot but before dispatch
*   **Then** recipient and channel authority are revalidated
*   **And** no former recipient sees content
*   **And** files require accepted object ids
*   **And** the outcome is recorded against `BP-BLUEPRINT-0059-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience

*   **Given** an explicitly managed group with changing membership
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a caller supplies a parent list, an uploaded recipient role or a priority flag
*   **Then** the audience is not expanded and no emergency authority is gained
*   **And** a class message binds the current resource and accepted file identities
*   **And** the outcome is recorded against `BP-BLUEPRINT-0282-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload

*   **Given** an explicitly managed group with changing membership
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a guardian relationship is revoked or a participant is blocked, and search and historical conversation reload run
*   **Then** only currently allowed data is returned
*   **And** no hit count leaks
*   **And** the outcome is recorded against `BP-BLUEPRINT-0284-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch

*   **Given** an explicitly managed group with changing membership
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** the process crashes after message acceptance and before provider dispatch
*   **Then** the durable audience and recipient records survive
*   **And** provider and read states remain distinct
*   **And** the outcome is recorded against `BP-BLUEPRINT-0478-R03-AC-001` and its evidence appears in the Test Coverage Map

---

### US-31.7 — Report cards are content-addressed, linked and revocable

#### Scenario: BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum

*   **Given** published grades for a frozen cohort, a template and a renderer
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** generation is repeated, a source changes concurrently, the period, template or curriculum is wrong, rendering is partial and access crosses scope
*   **Then** the same exact document or a typed failure is produced each time
*   **And** the outcome is recorded against `BP-REPORT-CARD-ISSUE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field

*   **Given** published grades for a frozen cohort, a template and a renderer
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a grade changes during rendering, or an unapproved rank or GPA field is added
*   **Then** issue fails
*   **And** a valid correction creates a linked, content-addressed reissue
*   **And** the outcome is recorded against `BP-BLUEPRINT-0056-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued

*   **Given** published grades for a frozen cohort, a template and a renderer
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a client-generated PDF or an incomplete renderer result is submitted
*   **Then** it cannot be issued
*   **And** server issue binds source, template, locale and hash
*   **And** a correction retains the prior artifact
*   **And** the outcome is recorded against `BP-BLUEPRINT-0065-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering

*   **Given** published grades for a frozen cohort, a template and a renderer
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** the source changes or rendering fails midway
*   **Then** no issued artifact exists
*   **And** a valid retry binds one cohort, policy and template hash
*   **And** a correction produces a linked reissue
*   **And** the outcome is recorded against `BP-BLUEPRINT-0187-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval

*   **Given** published grades for a frozen cohort, a template and a renderer
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a recipient channel fails after a valid issue and another guardian is revoked before retrieval
*   **Then** publication stays true and the failed delivery stays failed
*   **And** the revoked retrieval denies
*   **And** no extra rank or GPA fields appear
*   **And** the outcome is recorded against `BP-BLUEPRINT-0188-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run

*   **Given** published grades for a frozen cohort, a template and a renderer
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** grades are corrected during a report-card run
*   **Then** a complete frozen cohort is issued
*   **And** the correction supersedes through a linked report rather than overwriting or adding unapproved rank fields
*   **And** the outcome is recorded against `BP-BLUEPRINT-0475-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts

*   **Given** an issued report card whose source grade is corrected afterwards
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** supersession, revoked access, a lost download and a source correction occur
*   **Then** both versions and their receipts are retained
*   **And** only the current authorized issue is presented
*   **And** the outcome is recorded against `BP-REPORT-CARD-REISSUE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field

*   **Given** an issued report card whose source grade is corrected afterwards
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a grade changes during rendering, or an unapproved rank or GPA field is added
*   **Then** issue fails
*   **And** a valid correction creates a linked, content-addressed reissue
*   **And** the outcome is recorded against `BP-BLUEPRINT-0056-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering

*   **Given** an issued report card whose source grade is corrected afterwards
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** the source changes or rendering fails midway
*   **Then** no issued artifact exists
*   **And** a valid retry binds one cohort, policy and template hash
*   **And** a correction produces a linked reissue
*   **And** the outcome is recorded against `BP-BLUEPRINT-0187-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run

*   **Given** an issued report card whose source grade is corrected afterwards
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** grades are corrected during a report-card run
*   **Then** a complete frozen cohort is issued
*   **And** the correction supersedes through a linked report rather than overwriting or adding unapproved rank fields
*   **And** the outcome is recorded against `BP-BLUEPRINT-0475-R02-AC-001` and its evidence appears in the Test Coverage Map

---

### US-31.8 — Statements are complete, multi-currency and reconstructable; write-offs are bounded

#### Scenario: BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal

*   **Given** an outstanding obligation, a write-off policy and separate preparer and approver
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a write-off is prepared and approved with preparer/approver separation, a reason, a threshold, a currency, notice/appeal, tax/accounting treatment and a concurrent payment
*   **Then** excess and hidden deletion are prevented
*   **And** the original obligation and receipts remain attributable
*   **And** the outcome is recorded against `BP-DEBT-WRITEOFF-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source

*   **Given** an outstanding obligation, a write-off policy and separate preparer and approver
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a refund, a credit and a reversal race on one settled source, and the provider refund times out
*   **Then** no transition exceeds the remaining headroom
*   **And** the provider refund timeout stays indeterminate
*   **And** original receipts remain attributable
*   **And** the outcome is recorded against `BP-BLUEPRINT-0269-R05-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit

*   **Given** a payer with settled, pending, disputed and indeterminate amounts in more than one currency
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a statement is viewed with a stable cohort, rows in different currencies, a source version, a cap or estimate and varying authorization
*   **Then** the complete stable cohort, row currency, source version, cap or estimate and authorization are explicit
*   **And** currencies are never silently summed
*   **And** the outcome is recorded against `BP-STATEMENT-VIEW-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund

*   **Given** a payer with settled, pending, disputed and indeterminate amounts in more than one currency
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** an invoice policy changes and a refund is processed
*   **Then** the original invoice, settlement and correction facts remain reconstructable
*   **And** a mutable balance cannot replace them
*   **And** the outcome is recorded against `BP-BLUEPRINT-0248-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete

*   **Given** a payer with settled, pending, disputed and indeterminate amounts
*   **When** the payer views the statement
*   **Then** a complete currency-grouped as-of projection is received
*   **And** paging cannot remove an obligation from the total
*   **And** the outcome is recorded against `BP-BLUEPRINT-0249-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt

*   **Given** a payer with settled, pending, disputed and indeterminate amounts in more than one currency
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a success redirect and an accepted request occur, then a later authenticated settlement, then duplicate receipt-generation requests, then a correction
*   **Then** the redirect and accepted request produce no settled receipt, and a request before authoritative reconciliation cannot issue a success artifact
*   **And** the authenticated settlement creates one attributable document and separate recipient delivery operations
*   **And** duplicate generation requests resolve to one safely rendered, content-addressed receipt bound to the settlement and source version
*   **And** a correction issues a linked version and retrieval revalidates the recipient's current authority
*   **And** a send acknowledgement cannot change settlement state
*   **And** the outcome is recorded against `BP-BLUEPRINT-0267-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency

*   **Given** a payer with settled, pending, disputed and indeterminate amounts in more than one currency
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale, revoked and cross-school actors
*   **When** a filtered, paginated view and an export for the same as-of cohort are compared
*   **Then** they agree exactly by currency
*   **And** no unauthorized rows, omitted pages or implicit conversion alters totals
*   **And** the outcome is recorded against `BP-BLUEPRINT-0274-R03-AC-001` and its evidence appears in the Test Coverage Map

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-RECORD-BOUNDARIES.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every | D1 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-ACADEMIC-ASSIGNMENT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D1 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0050-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority | D1 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0087-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry | D1 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0130-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save | D1 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0178-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one | D1 | `BP-ACADEMIC-CALENDAR-001` | `BP-ACADEMIC-CALENDAR-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D1 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0050-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule | D1 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0173-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | D1 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0351-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid | D1 | `BP-ACADEMIC-COHORT-001` | `BP-ACADEMIC-COHORT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D1 | `BP-ACADEMIC-COHORT-001` | `BP-BLUEPRINT-0050-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment | D1 | `BP-ATTENDANCE-COMMIT-001` | `BP-ATTENDANCE-COMMIT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change | D1 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0054-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit | D1 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0316-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D1 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0366-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D1 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0473-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session | D1 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0518-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit | D1 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0524-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable | D1 | `BP-ATTENDANCE-CORRECT-001` | `BP-ATTENDANCE-CORRECT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change | D1 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0054-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D1 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0366-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D1 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0473-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session | D1 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0518-R06-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior | D1 | `BP-ATTENDANCE-POLICY-001` | `BP-ATTENDANCE-POLICY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each | D1 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0053-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session | D1 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0518-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D1 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0529-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-ATTENDANCE-PROJECTION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0054-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0186-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0518-R07-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0529-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0534-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0535-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0536-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school | D1 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0537-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct | D1 | `BP-ATTENDANCE-SESSION-001` | `BP-ATTENDANCE-SESSION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each | D1 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0053-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D1 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0473-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session | D1 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0518-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct | D1 | `BP-BLUEPRINT-0049-001` | `BP-BLUEPRINT-0049-AC-001` | `SPEC-CASE requirement-trace` |
| BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal | D1 | `BP-DEBT-WRITEOFF-001` | `BP-DEBT-WRITEOFF-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source | D1 | `BP-DEBT-WRITEOFF-001` | `BP-BLUEPRINT-0269-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion | D1 | `BP-ENROLMENT-CREATE-001` | `BP-ENROLMENT-CREATE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer | D1 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0051-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort | D1 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0204-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement | D1 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0205-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race | D1 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0215-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score | D1 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0470-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist | D1 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0471-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications | D1 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0545-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into | D1 | `BP-INSTITUTION-MODEL-SEMANTICS-001` | `BP-INSTITUTION-MODEL-SEMANTICS-AC-001` | `SPEC-CASE requirement-trace` |
| BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure | D1 | `BP-MESSAGE-CLASS-001` | `BP-MESSAGE-CLASS-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch | D1 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0059-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D1 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0282-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients | D1 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0285-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch | D1 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0478-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send | D1 | `BP-MESSAGE-DIRECT-001` | `BP-MESSAGE-DIRECT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch | D1 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0059-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D1 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0282-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D1 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0284-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection | D1 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0318-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch | D1 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0478-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility | D1 | `BP-MESSAGE-GROUP-001` | `BP-MESSAGE-GROUP-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch | D1 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0059-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D1 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0282-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D1 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0284-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch | D1 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0478-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum | D1 | `BP-REPORT-CARD-ISSUE-001` | `BP-REPORT-CARD-ISSUE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D1 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0056-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued | D1 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0065-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering | D1 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0187-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval | D1 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0188-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run | D1 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0475-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts | D1 | `BP-REPORT-CARD-REISSUE-001` | `BP-REPORT-CARD-REISSUE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D1 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0056-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering | D1 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0187-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run | D1 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0475-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit | D1 | `BP-STATEMENT-VIEW-001` | `BP-STATEMENT-VIEW-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund | D1 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0248-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete | D1 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0249-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt | D1 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0267-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency | D1 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0274-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover | D1 | `BP-TRANSFER-INTERNAL-001` | `BP-TRANSFER-INTERNAL-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer | D1 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0051-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority | D1 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0087-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover | D1 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0206-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry | D1 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0208-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist | D1 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0471-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity | D1 | `BP-ACADEMIC-RESOURCE-VERSION-001` | `BP-ACADEMIC-RESOURCE-VERSION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every | D2 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-ACADEMIC-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every` |
| BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D2 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0050-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority | D2 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0087-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry | D2 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0130-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry` |
| BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save | D2 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0178-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save` |
| BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one | D2 | `BP-ACADEMIC-CALENDAR-001` | `BP-ACADEMIC-CALENDAR-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one` |
| BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D2 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0050-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule | D2 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0173-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule` |
| BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | D2 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0351-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution` |
| BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid | D2 | `BP-ACADEMIC-COHORT-001` | `BP-ACADEMIC-COHORT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid` |
| BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D2 | `BP-ACADEMIC-COHORT-001` | `BP-BLUEPRINT-0050-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment | D2 | `BP-ATTENDANCE-COMMIT-001` | `BP-ATTENDANCE-COMMIT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment` |
| BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change | D2 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0054-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit | D2 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0316-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit` |
| BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D2 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0366-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D2 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0473-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session | D2 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0518-R05-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit | D2 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0524-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit` |
| BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable | D2 | `BP-ATTENDANCE-CORRECT-001` | `BP-ATTENDANCE-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable` |
| BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change | D2 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0054-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D2 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0366-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D2 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0473-R05-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session | D2 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0518-R06-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior | D2 | `BP-ATTENDANCE-POLICY-001` | `BP-ATTENDANCE-POLICY-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior` |
| BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each | D2 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0053-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session | D2 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0518-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D2 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0529-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-ATTENDANCE-PROJECTION-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled` |
| BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0054-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0186-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions` |
| BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0518-R07-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0529-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0534-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page` |
| BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0535-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows` |
| BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0536-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases` |
| BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school | D2 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0537-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school` |
| BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct | D2 | `BP-ATTENDANCE-SESSION-001` | `BP-ATTENDANCE-SESSION-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct` |
| BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each | D2 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0053-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D2 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0473-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session | D2 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0518-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct | D2 | `BP-BLUEPRINT-0049-001` | `BP-BLUEPRINT-0049-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct` |
| BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal | D2 | `BP-DEBT-WRITEOFF-001` | `BP-DEBT-WRITEOFF-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal` |
| BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source | D2 | `BP-DEBT-WRITEOFF-001` | `BP-BLUEPRINT-0269-R05-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source` |
| BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion | D2 | `BP-ENROLMENT-CREATE-001` | `BP-ENROLMENT-CREATE-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion` |
| BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer | D2 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0051-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort | D2 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0204-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort` |
| BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement | D2 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0205-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement` |
| BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race | D2 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0215-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race` |
| BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score | D2 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0470-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score` |
| BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist | D2 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0471-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications | D2 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0545-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications` |
| BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into | D2 | `BP-INSTITUTION-MODEL-SEMANTICS-001` | `BP-INSTITUTION-MODEL-SEMANTICS-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into` |
| BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure | D2 | `BP-MESSAGE-CLASS-001` | `BP-MESSAGE-CLASS-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure` |
| BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch | D2 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0059-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D2 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0282-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients | D2 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0285-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients` |
| BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch | D2 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0478-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send | D2 | `BP-MESSAGE-DIRECT-001` | `BP-MESSAGE-DIRECT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send` |
| BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch | D2 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0059-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D2 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0282-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D2 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0284-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection | D2 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0318-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection` |
| BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch | D2 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0478-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility | D2 | `BP-MESSAGE-GROUP-001` | `BP-MESSAGE-GROUP-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility` |
| BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch | D2 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0059-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D2 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0282-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D2 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0284-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch | D2 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0478-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch` |
| BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum | D2 | `BP-REPORT-CARD-ISSUE-001` | `BP-REPORT-CARD-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum` |
| BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D2 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0056-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued | D2 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0065-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued` |
| BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering | D2 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0187-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval | D2 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0188-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval` |
| BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run | D2 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0475-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run` |
| BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts | D2 | `BP-REPORT-CARD-REISSUE-001` | `BP-REPORT-CARD-REISSUE-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts` |
| BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D2 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0056-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering | D2 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0187-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run | D2 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0475-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run` |
| BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit | D2 | `BP-STATEMENT-VIEW-001` | `BP-STATEMENT-VIEW-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit` |
| BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund | D2 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0248-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund` |
| BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete | D2 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0249-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete` |
| BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt | D2 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0267-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency | D2 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0274-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency` |
| BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover | D2 | `BP-TRANSFER-INTERNAL-001` | `BP-TRANSFER-INTERNAL-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover` |
| BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer | D2 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0051-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority | D2 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0087-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover | D2 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0206-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover` |
| BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry | D2 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0208-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry` |
| BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist | D2 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0471-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity | D2 | `BP-ACADEMIC-RESOURCE-VERSION-001` | `BP-ACADEMIC-RESOURCE-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-policy-helper.spec.ts::policy: BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity` |
| BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every | D3 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-ACADEMIC-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every` |
| BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D3 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0050-R03-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority | D3 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0087-R01-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry | D3 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0130-R03-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry` |
| BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save | D3 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0178-R01-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save` |
| BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one | D3 | `BP-ACADEMIC-CALENDAR-001` | `BP-ACADEMIC-CALENDAR-AC-001` | `JEST-CASE backend/src/common/date-query.helper.spec.ts::primitive: BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one` |
| BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D3 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0050-R01-AC-001` | `JEST-CASE backend/src/common/date-query.helper.spec.ts::primitive: BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule | D3 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0173-R01-AC-001` | `JEST-CASE backend/src/common/date-query.helper.spec.ts::primitive: BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule` |
| BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | D3 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0351-R03-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution` |
| BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid | D3 | `BP-ACADEMIC-COHORT-001` | `BP-ACADEMIC-COHORT-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid` |
| BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D3 | `BP-ACADEMIC-COHORT-001` | `BP-BLUEPRINT-0050-R02-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment | D3 | `BP-ATTENDANCE-COMMIT-001` | `BP-ATTENDANCE-COMMIT-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment` |
| BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change | D3 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0054-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit | D3 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0316-R03-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit` |
| BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D3 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0366-R03-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D3 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0473-R04-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session | D3 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0518-R05-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit | D3 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0524-R02-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit` |
| BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable | D3 | `BP-ATTENDANCE-CORRECT-001` | `BP-ATTENDANCE-CORRECT-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable` |
| BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change | D3 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0054-R02-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D3 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0366-R04-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D3 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0473-R05-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session | D3 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0518-R06-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior | D3 | `BP-ATTENDANCE-POLICY-001` | `BP-ATTENDANCE-POLICY-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior` |
| BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each | D3 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0053-R02-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session | D3 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0518-R01-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D3 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0529-R01-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-ATTENDANCE-PROJECTION-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::primitive: BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled` |
| BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0054-R03-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::primitive: BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0186-R03-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::primitive: BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions` |
| BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0518-R07-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0529-R02-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::primitive: BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0534-R01-AC-001` | `JEST-CASE backend/src/common/keyset-pagination.helper.spec.ts::primitive: BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page` |
| BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0535-AC-001` | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::primitive: BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows` |
| BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0536-AC-001` | `JEST-CASE backend/src/common/keyset-pagination.helper.spec.ts::primitive: BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases` |
| BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school | D3 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0537-AC-001` | `JEST-CASE backend/src/common/keyset-pagination.helper.spec.ts::primitive: BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school` |
| BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct | D3 | `BP-ATTENDANCE-SESSION-001` | `BP-ATTENDANCE-SESSION-AC-001` | `JEST-CASE backend/src/common/utc-calendar-day.spec.ts::primitive: BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct` |
| BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each | D3 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0053-R01-AC-001` | `JEST-CASE backend/src/common/utc-calendar-day.spec.ts::primitive: BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D3 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0473-R01-AC-001` | `JEST-CASE backend/src/common/utc-calendar-day.spec.ts::primitive: BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session | D3 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0518-R02-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct | D3 | `BP-BLUEPRINT-0049-001` | `BP-BLUEPRINT-0049-AC-001` | `JEST-CASE backend/src/common/pii-mask.util.spec.ts::primitive: BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct` |
| BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal | D3 | `BP-DEBT-WRITEOFF-001` | `BP-DEBT-WRITEOFF-AC-001` | `JEST-CASE backend/src/common/exact-money.decorator.spec.ts::primitive: BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal` |
| BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source | D3 | `BP-DEBT-WRITEOFF-001` | `BP-BLUEPRINT-0269-R05-AC-001` | `JEST-CASE backend/src/common/exact-money.decorator.spec.ts::primitive: BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source` |
| BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion | D3 | `BP-ENROLMENT-CREATE-001` | `BP-ENROLMENT-CREATE-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion` |
| BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer | D3 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0051-R01-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort | D3 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0204-R01-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort` |
| BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement | D3 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0205-R01-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement` |
| BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race | D3 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0215-R02-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race` |
| BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score | D3 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0470-R04-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score` |
| BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist | D3 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0471-R01-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications | D3 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0545-R04-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications` |
| BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into | D3 | `BP-INSTITUTION-MODEL-SEMANTICS-001` | `BP-INSTITUTION-MODEL-SEMANTICS-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::primitive: BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into` |
| BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure | D3 | `BP-MESSAGE-CLASS-001` | `BP-MESSAGE-CLASS-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure` |
| BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch | D3 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0059-R03-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D3 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0282-R03-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients | D3 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0285-R02-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients` |
| BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch | D3 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0478-R02-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send | D3 | `BP-MESSAGE-DIRECT-001` | `BP-MESSAGE-DIRECT-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send` |
| BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch | D3 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0059-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D3 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0282-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D3 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0284-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection | D3 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0318-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection` |
| BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch | D3 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0478-R01-AC-001` | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::primitive: BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility | D3 | `BP-MESSAGE-GROUP-001` | `BP-MESSAGE-GROUP-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility` |
| BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch | D3 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0059-R02-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D3 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0282-R02-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D3 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0284-R02-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch | D3 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0478-R03-AC-001` | `JEST-CASE backend/src/common/organization-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch` |
| BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum | D3 | `BP-REPORT-CARD-ISSUE-001` | `BP-REPORT-CARD-ISSUE-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum` |
| BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D3 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0056-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued | D3 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0065-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued` |
| BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering | D3 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0187-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval | D3 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0188-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval` |
| BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run | D3 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0475-R01-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run` |
| BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts | D3 | `BP-REPORT-CARD-REISSUE-001` | `BP-REPORT-CARD-REISSUE-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts` |
| BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D3 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0056-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering | D3 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0187-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run | D3 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0475-R02-AC-001` | `JEST-CASE backend/src/common/storage-object.spec.ts::primitive: BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run` |
| BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit | D3 | `BP-STATEMENT-VIEW-001` | `BP-STATEMENT-VIEW-AC-001` | `JEST-CASE backend/src/common/canonical-currency.decorator.spec.ts::primitive: BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit` |
| BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund | D3 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0248-R02-AC-001` | `JEST-CASE backend/src/common/canonical-currency.decorator.spec.ts::primitive: BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund` |
| BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete | D3 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0249-R01-AC-001` | `JEST-CASE backend/src/common/canonical-currency.decorator.spec.ts::primitive: BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete` |
| BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt | D3 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0267-R01-AC-001` | `JEST-CASE backend/src/common/canonical-currency.decorator.spec.ts::primitive: BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency | D3 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0274-R03-AC-001` | `JEST-CASE backend/src/common/keyset-pagination.helper.spec.ts::primitive: BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency` |
| BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover | D3 | `BP-TRANSFER-INTERNAL-001` | `BP-TRANSFER-INTERNAL-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::primitive: BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover` |
| BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer | D3 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0051-R02-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::primitive: BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority | D3 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0087-R02-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::primitive: BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover | D3 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0206-R01-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::primitive: BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover` |
| BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry | D3 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0208-R01-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::primitive: BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry` |
| BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist | D3 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0471-R02-AC-001` | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::primitive: BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity | D3 | `BP-ACADEMIC-RESOURCE-VERSION-001` | `BP-ACADEMIC-RESOURCE-VERSION-AC-001` | `JEST-CASE backend/src/common/natural-key-lock.helper.spec.ts::primitive: BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity` |
| BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every | D4 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-ACADEMIC-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/academic/academic-assignment.record-boundary.spec.ts::journey: BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every` |
| BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D4 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0050-R03-AC-001` | `JEST-CASE backend/src/academic/academic-assignment.record-boundary.spec.ts::journey: BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority | D4 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0087-R01-AC-001` | `JEST-CASE backend/src/academic/academic-assignment.record-boundary.spec.ts::journey: BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry | D4 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0130-R03-AC-001` | `JEST-CASE backend/src/academic/academic-assignment.record-boundary.spec.ts::journey: BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry` |
| BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save | D4 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0178-R01-AC-001` | `JEST-CASE backend/src/academic/academic-assignment.record-boundary.spec.ts::journey: BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save` |
| BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one | D4 | `BP-ACADEMIC-CALENDAR-001` | `BP-ACADEMIC-CALENDAR-AC-001` | `JEST-CASE backend/src/academic/academic-calendar.record-boundary.spec.ts::journey: BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one` |
| BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D4 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0050-R01-AC-001` | `JEST-CASE backend/src/academic/academic-calendar.record-boundary.spec.ts::journey: BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule | D4 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0173-R01-AC-001` | `JEST-CASE backend/src/academic/academic-calendar.record-boundary.spec.ts::journey: BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule` |
| BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | D4 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0351-R03-AC-001` | `JEST-CASE backend/src/academic/academic-calendar.record-boundary.spec.ts::journey: BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution` |
| BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid | D4 | `BP-ACADEMIC-COHORT-001` | `BP-ACADEMIC-COHORT-AC-001` | `JEST-CASE backend/src/academic/academic-cohort.record-boundary.spec.ts::journey: BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid` |
| BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D4 | `BP-ACADEMIC-COHORT-001` | `BP-BLUEPRINT-0050-R02-AC-001` | `JEST-CASE backend/src/academic/academic-cohort.record-boundary.spec.ts::journey: BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment | D4 | `BP-ATTENDANCE-COMMIT-001` | `BP-ATTENDANCE-COMMIT-AC-001` | `JEST-CASE backend/src/attendance/attendance-commit.record-boundary.spec.ts::journey: BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment` |
| BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change | D4 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0054-R01-AC-001` | `DART-CASE apps/flutter/test/core/offline/attendance_roster_conflict_test.dart::journey: BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit | D4 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0316-R03-AC-001` | `JEST-CASE backend/src/attendance/attendance-commit.record-boundary.spec.ts::journey: BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit` |
| BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D4 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0366-R03-AC-001` | `JEST-CASE backend/src/attendance/attendance-commit.record-boundary.spec.ts::journey: BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D4 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0473-R04-AC-001` | `DART-CASE apps/flutter/test/core/offline/attendance_roster_conflict_test.dart::journey: BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session | D4 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0518-R05-AC-001` | `JEST-CASE backend/src/attendance/attendance-commit.record-boundary.spec.ts::journey: BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit | D4 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0524-R02-AC-001` | `DART-CASE apps/flutter/test/core/offline/attendance_roster_conflict_test.dart::journey: BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit` |
| BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable | D4 | `BP-ATTENDANCE-CORRECT-001` | `BP-ATTENDANCE-CORRECT-AC-001` | `JEST-CASE backend/src/attendance/attendance-correction.record-boundary.spec.ts::journey: BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable` |
| BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change | D4 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0054-R02-AC-001` | `DART-CASE apps/flutter/test/core/offline/attendance_roster_conflict_test.dart::journey: BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D4 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0366-R04-AC-001` | `JEST-CASE backend/src/attendance/attendance-correction.record-boundary.spec.ts::journey: BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D4 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0473-R05-AC-001` | `DART-CASE apps/flutter/test/core/offline/attendance_roster_conflict_test.dart::journey: BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session | D4 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0518-R06-AC-001` | `JEST-CASE backend/src/attendance/attendance-correction.record-boundary.spec.ts::journey: BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior | D4 | `BP-ATTENDANCE-POLICY-001` | `BP-ATTENDANCE-POLICY-AC-001` | `JEST-CASE backend/src/attendance/attendance-policy.record-boundary.spec.ts::journey: BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior` |
| BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each | D4 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0053-R02-AC-001` | `JEST-CASE backend/src/attendance/attendance-policy.record-boundary.spec.ts::journey: BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session | D4 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0518-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-policy.record-boundary.spec.ts::journey: BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D4 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0529-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-policy.record-boundary.spec.ts::journey: BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-ATTENDANCE-PROJECTION-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled` |
| BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0054-R03-AC-001` | `DART-CASE apps/flutter/test/core/offline/attendance_roster_conflict_test.dart::journey: BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0186-R03-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions` |
| BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0518-R07-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0529-R02-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0534-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page` |
| BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0535-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows` |
| BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0536-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases` |
| BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school | D4 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0537-AC-001` | `JEST-CASE backend/src/attendance/attendance-projection.record-boundary.spec.ts::journey: BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school` |
| BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct | D4 | `BP-ATTENDANCE-SESSION-001` | `BP-ATTENDANCE-SESSION-AC-001` | `JEST-CASE backend/src/attendance/attendance-session.record-boundary.spec.ts::journey: BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct` |
| BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each | D4 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0053-R01-AC-001` | `JEST-CASE backend/src/attendance/attendance-session.record-boundary.spec.ts::journey: BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D4 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0473-R01-AC-001` | `DART-CASE apps/flutter/test/core/offline/attendance_roster_conflict_test.dart::journey: BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session | D4 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0518-R02-AC-001` | `JEST-CASE backend/src/attendance/attendance-session.record-boundary.spec.ts::journey: BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct | D4 | `BP-BLUEPRINT-0049-001` | `BP-BLUEPRINT-0049-AC-001` | `JEST-CASE backend/src/students/learner-projection-partition.record-boundary.spec.ts::journey: BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct` |
| BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal | D4 | `BP-DEBT-WRITEOFF-001` | `BP-DEBT-WRITEOFF-AC-001` | `JEST-CASE backend/src/finance/debt-writeoff.record-boundary.spec.ts::journey: BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal` |
| BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source | D4 | `BP-DEBT-WRITEOFF-001` | `BP-BLUEPRINT-0269-R05-AC-001` | `JEST-CASE backend/src/finance/debt-writeoff.record-boundary.spec.ts::journey: BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source` |
| BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion | D4 | `BP-ENROLMENT-CREATE-001` | `BP-ENROLMENT-CREATE-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion` |
| BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer | D4 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0051-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort | D4 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0204-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort` |
| BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement | D4 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0205-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement` |
| BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race | D4 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0215-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race` |
| BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score | D4 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0470-R04-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score` |
| BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist | D4 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0471-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications | D4 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0545-R04-AC-001` | `JEST-CASE backend/src/enrollments/enrolment-create.record-boundary.spec.ts::journey: BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications` |
| BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into | D4 | `BP-INSTITUTION-MODEL-SEMANTICS-001` | `BP-INSTITUTION-MODEL-SEMANTICS-AC-001` | `JEST-CASE backend/src/academic/institution-model-semantics.record-boundary.spec.ts::journey: BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into` |
| BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure | D4 | `BP-MESSAGE-CLASS-001` | `BP-MESSAGE-CLASS-AC-001` | `JEST-CASE backend/src/messages/message-class.record-boundary.spec.ts::journey: BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure` |
| BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch | D4 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0059-R03-AC-001` | `JEST-CASE backend/src/messages/message-class.record-boundary.spec.ts::journey: BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D4 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0282-R03-AC-001` | `JEST-CASE backend/src/messages/message-class.record-boundary.spec.ts::journey: BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients | D4 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0285-R02-AC-001` | `JEST-CASE backend/src/messages/message-class.record-boundary.spec.ts::journey: BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients` |
| BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch | D4 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0478-R02-AC-001` | `JEST-CASE backend/src/messages/message-class.record-boundary.spec.ts::journey: BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send | D4 | `BP-MESSAGE-DIRECT-001` | `BP-MESSAGE-DIRECT-AC-001` | `JEST-CASE backend/src/messages/message-direct.record-boundary.spec.ts::journey: BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send` |
| BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch | D4 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0059-R01-AC-001` | `JEST-CASE backend/src/messages/message-direct.record-boundary.spec.ts::journey: BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D4 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0282-R01-AC-001` | `JEST-CASE backend/src/messages/message-direct.record-boundary.spec.ts::journey: BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D4 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0284-R01-AC-001` | `JEST-CASE backend/src/messages/message-direct.record-boundary.spec.ts::journey: BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection | D4 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0318-R01-AC-001` | `JEST-CASE backend/src/messages/message-direct.record-boundary.spec.ts::journey: BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection` |
| BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch | D4 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0478-R01-AC-001` | `JEST-CASE backend/src/messages/message-direct.record-boundary.spec.ts::journey: BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility | D4 | `BP-MESSAGE-GROUP-001` | `BP-MESSAGE-GROUP-AC-001` | `JEST-CASE backend/src/messages/message-group.record-boundary.spec.ts::journey: BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility` |
| BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch | D4 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0059-R02-AC-001` | `JEST-CASE backend/src/messages/message-group.record-boundary.spec.ts::journey: BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D4 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0282-R02-AC-001` | `JEST-CASE backend/src/messages/message-group.record-boundary.spec.ts::journey: BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D4 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0284-R02-AC-001` | `JEST-CASE backend/src/messages/message-group.record-boundary.spec.ts::journey: BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch | D4 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0478-R03-AC-001` | `JEST-CASE backend/src/messages/message-group.record-boundary.spec.ts::journey: BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch` |
| BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum | D4 | `BP-REPORT-CARD-ISSUE-001` | `BP-REPORT-CARD-ISSUE-AC-001` | `JEST-CASE backend/src/grades/report-card-issue.record-boundary.spec.ts::journey: BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum` |
| BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D4 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0056-R01-AC-001` | `JEST-CASE backend/src/grades/report-card-issue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued | D4 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0065-R02-AC-001` | `JEST-CASE backend/src/grades/report-card-issue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued` |
| BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering | D4 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0187-R01-AC-001` | `JEST-CASE backend/src/grades/report-card-issue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval | D4 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0188-R01-AC-001` | `JEST-CASE backend/src/grades/report-card-issue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval` |
| BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run | D4 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0475-R01-AC-001` | `JEST-CASE backend/src/grades/report-card-issue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run` |
| BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts | D4 | `BP-REPORT-CARD-REISSUE-001` | `BP-REPORT-CARD-REISSUE-AC-001` | `JEST-CASE backend/src/grades/report-card-reissue.record-boundary.spec.ts::journey: BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts` |
| BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D4 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0056-R02-AC-001` | `JEST-CASE backend/src/grades/report-card-reissue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering | D4 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0187-R02-AC-001` | `JEST-CASE backend/src/grades/report-card-reissue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run | D4 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0475-R02-AC-001` | `JEST-CASE backend/src/grades/report-card-reissue.record-boundary.spec.ts::journey: BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run` |
| BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit | D4 | `BP-STATEMENT-VIEW-001` | `BP-STATEMENT-VIEW-AC-001` | `JEST-CASE backend/src/finance/statement-view.record-boundary.spec.ts::journey: BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit` |
| BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund | D4 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0248-R02-AC-001` | `JEST-CASE backend/src/finance/statement-view.record-boundary.spec.ts::journey: BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund` |
| BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete | D4 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0249-R01-AC-001` | `JEST-CASE backend/src/finance/statement-view.record-boundary.spec.ts::journey: BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete` |
| BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt | D4 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0267-R01-AC-001` | `JEST-CASE backend/src/finance/statement-view.record-boundary.spec.ts::journey: BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency | D4 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0274-R03-AC-001` | `JEST-CASE backend/src/finance/statement-view.record-boundary.spec.ts::journey: BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency` |
| BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover | D4 | `BP-TRANSFER-INTERNAL-001` | `BP-TRANSFER-INTERNAL-AC-001` | `JEST-CASE backend/src/students/transfer-internal.record-boundary.spec.ts::journey: BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover` |
| BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer | D4 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0051-R02-AC-001` | `JEST-CASE backend/src/students/transfer-internal.record-boundary.spec.ts::journey: BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority | D4 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0087-R02-AC-001` | `JEST-CASE backend/src/students/transfer-internal.record-boundary.spec.ts::journey: BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover | D4 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0206-R01-AC-001` | `JEST-CASE backend/src/students/transfer-internal.record-boundary.spec.ts::journey: BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover` |
| BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry | D4 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0208-R01-AC-001` | `JEST-CASE backend/src/students/transfer-internal.record-boundary.spec.ts::journey: BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry` |
| BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist | D4 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0471-R02-AC-001` | `JEST-CASE backend/src/students/transfer-internal.record-boundary.spec.ts::journey: BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity | D4 | `BP-ACADEMIC-RESOURCE-VERSION-001` | `BP-ACADEMIC-RESOURCE-VERSION-AC-001` | `JEST-CASE backend/src/academic/academic-resource-version.record-boundary.spec.ts::journey: BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity` |
| BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every | D5 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-ACADEMIC-ASSIGNMENT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ACADEMIC-ASSIGNMENT-AC-001: Overlap, stale employment, scope change, removal and concurrent assignment revalidate every` |
| BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D5 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0050-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0050-R03-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority | D5 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0087-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0087-R01-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry | D5 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0130-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0130-R03-AC-001: A payer requests pickup/clinical data or a teacher acts after assignment expiry` |
| BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save | D5 | `BP-ACADEMIC-ASSIGNMENT-001` | `BP-BLUEPRINT-0178-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0178-R01-AC-001: Remove or expire subject assignment just before grade save` |
| BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one | D5 | `BP-ACADEMIC-CALENDAR-001` | `BP-ACADEMIC-CALENDAR-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ACADEMIC-CALENDAR-AC-001: Overlap, invalid local date, concurrent edit, published dependency and rollback cases retain one` |
| BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D5 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0050-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0050-R01-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule | D5 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0173-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0173-R01-AC-001: Submit overlapping terms, impossible local time, cross-school room and concurrent schedule` |
| BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution | D5 | `BP-ACADEMIC-CALENDAR-001` | `BP-BLUEPRINT-0351-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0351-R03-AC-001: CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution` |
| BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid | D5 | `BP-ACADEMIC-COHORT-001` | `BP-ACADEMIC-COHORT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ACADEMIC-COHORT-AC-001: Period, level, capacity, sibling-school and concurrent change cases cannot create an invalid` |
| BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use | D5 | `BP-ACADEMIC-COHORT-001` | `BP-BLUEPRINT-0050-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0050-R02-AC-001: Race two enrolments for one remaining seat and supersede configuration in use` |
| BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment | D5 | `BP-ATTENDANCE-COMMIT-001` | `BP-ATTENDANCE-COMMIT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ATTENDANCE-COMMIT-AC-001: Unmarked/added/removed learner, concurrent edit, stale policy/assignment` |
| BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change | D5 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0054-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0054-R01-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit | D5 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0316-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0316-R03-AC-001: A stale roster submission cannot overwrite another teacher's commit` |
| BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D5 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0366-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0366-R03-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D5 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0473-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0473-R04-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session | D5 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0518-R05-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0518-R05-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit | D5 | `BP-ATTENDANCE-COMMIT-001` | `BP-BLUEPRINT-0524-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0524-R02-AC-001: Lose acknowledgement after offline aggregate attendance commit` |
| BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable | D5 | `BP-ATTENDANCE-CORRECT-001` | `BP-ATTENDANCE-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ATTENDANCE-CORRECT-AC-001: Prior version/provenance remains immutable` |
| BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change | D5 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0054-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0054-R02-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark | D5 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0366-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0366-R04-AC-001: Walk an authorized teacher through changed roster, unmarked defaults, confirmed bulk mark` |
| BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D5 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0473-R05-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0473-R05-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session | D5 | `BP-ATTENDANCE-CORRECT-001` | `BP-BLUEPRINT-0518-R06-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0518-R06-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior | D5 | `BP-ATTENDANCE-POLICY-001` | `BP-ATTENDANCE-POLICY-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ATTENDANCE-POLICY-AC-001: Duplicate/reserved configured_session_id, invalid status/transition, default-present behavior` |
| BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each | D5 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0053-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0053-R02-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session | D5 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0518-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0518-R01-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D5 | `BP-ATTENDANCE-POLICY-001` | `BP-BLUEPRINT-0529-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0529-R01-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-ATTENDANCE-PROJECTION-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ATTENDANCE-PROJECTION-AC-001: Session aggregation, unmarked/excused treatment, changed policy and incomplete data are labeled` |
| BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0054-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0054-R03-AC-001: Replay an offline aggregate after roster change` |
| BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0186-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0186-R03-AC-001: Leave a mark UNMARKED and compute projection under named denominator/exclusions` |
| BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0518-R07-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0518-R07-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0529-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0529-R02-AC-001: Have zero scheduled sessions and a cancelled/excused session correction` |
| BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0534-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0534-R01-AC-001: Export a partial/stale attendance page` |
| BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0535-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0535-AC-001: View another learner's course percentages and historical rows` |
| BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0536-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0536-AC-001: Request a lecturer register and advisory cases` |
| BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school | D5 | `BP-ATTENDANCE-PROJECTION-001` | `BP-BLUEPRINT-0537-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0537-AC-001: Filter institution attendance to a small identifiable cohort or another school` |
| BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct | D5 | `BP-ATTENDANCE-SESSION-001` | `BP-ATTENDANCE-SESSION-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ATTENDANCE-SESSION-AC-001: Two same-day sessions remain distinct` |
| BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each | D5 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0053-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0053-R01-AC-001: Open two configured sessions on one cohort/day and retry each` |
| BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks | D5 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0473-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0473-R01-AC-001: Load a roster, change enrollment elsewhere, then replay offline marks` |
| BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session | D5 | `BP-ATTENDANCE-SESSION-001` | `BP-BLUEPRINT-0518-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0518-R02-AC-001: Reuse existing attendance capture/commit IDs for a course session` |
| BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct | D5 | `BP-BLUEPRINT-0049-001` | `BP-BLUEPRINT-0049-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0049-AC-001: An attendance-authorized user requesting a learner projection receives no clinical, conduct` |
| BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal | D5 | `BP-DEBT-WRITEOFF-001` | `BP-DEBT-WRITEOFF-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-DEBT-WRITEOFF-AC-001: Preparer/approver separation, reason, threshold, currency, notice/appeal` |
| BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source | D5 | `BP-DEBT-WRITEOFF-001` | `BP-BLUEPRINT-0269-R05-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0269-R05-AC-001: Race refund, credit and reversal on one settled source` |
| BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion | D5 | `BP-ENROLMENT-CREATE-001` | `BP-ENROLMENT-CREATE-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ENROLMENT-CREATE-AC-001: Concurrent/replayed enrolment, capacity/period change, cross-school cohort and partial conversion` |
| BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer | D5 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0051-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0051-R01-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort | D5 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0204-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0204-R01-AC-001: Race enrolment for final seat with changed offer/period/cohort` |
| BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement | D5 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0205-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0205-R01-AC-001: Successful enrolment emits no guardian/payer grant, invoice, transport/boarding/activity placement` |
| BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race | D5 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0215-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0215-R02-AC-001: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race` |
| BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score | D5 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0470-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0470-R04-AC-001: Move an application directly from submitted to enrolled using an opaque score` |
| BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist | D5 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0471-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0471-R01-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications | D5 | `BP-ENROLMENT-CREATE-001` | `BP-BLUEPRINT-0545-R04-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0545-R04-AC-001: Reuse school admission endpoints for tertiary applications` |
| BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into | D5 | `BP-INSTITUTION-MODEL-SEMANTICS-001` | `BP-INSTITUTION-MODEL-SEMANTICS-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-INSTITUTION-MODEL-SEMANTICS-AC-001: A programme/module/credit registration or competency evidence request cannot be coerced into` |
| BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure | D5 | `BP-MESSAGE-CLASS-001` | `BP-MESSAGE-CLASS-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-MESSAGE-CLASS-AC-001: Stale roster/assignment, sibling class, guardian/learner relationship and partial audience failure` |
| BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch | D5 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0059-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0059-R03-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D5 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0282-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0282-R03-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients | D5 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0285-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0285-R02-AC-001: A partially materialized audience distinguishes estimates, exclusions and committed recipients` |
| BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch | D5 | `BP-MESSAGE-CLASS-001` | `BP-BLUEPRINT-0478-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0478-R02-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send | D5 | `BP-MESSAGE-DIRECT-001` | `BP-MESSAGE-DIRECT-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-MESSAGE-DIRECT-AC-001: Unrelated relationship, blocked/revoked participant, duplicate/lost send` |
| BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch | D5 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0059-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0059-R01-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D5 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0282-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0282-R01-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D5 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0284-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0284-R01-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection | D5 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0318-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0318-R01-AC-001: Restart and replay one local message yields one accepted append or a visible rejection` |
| BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch | D5 | `BP-MESSAGE-DIRECT-001` | `BP-BLUEPRINT-0478-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0478-R01-AC-001: Crash after message acceptance before provider dispatch` |
| BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility | D5 | `BP-MESSAGE-GROUP-001` | `BP-MESSAGE-GROUP-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-MESSAGE-GROUP-AC-001: Membership at send/read/effect time, participant changes, history visibility` |
| BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch | D5 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0059-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0059-R02-AC-001: Change a learner relationship after audience snapshot but before dispatch` |
| BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience | D5 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0282-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0282-R02-AC-001: A caller-supplied parent list, uploaded recipient role or priority flag cannot expand audience` |
| BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload | D5 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0284-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0284-R02-AC-001: After guardian relationship revocation or blocking, search and historical conversation reload` |
| BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch | D5 | `BP-MESSAGE-GROUP-001` | `BP-BLUEPRINT-0478-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0478-R03-AC-001: Crash after message acceptance before provider dispatch` |
| BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum | D5 | `BP-REPORT-CARD-ISSUE-001` | `BP-REPORT-CARD-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-REPORT-CARD-ISSUE-AC-001: Repeated generation, concurrent source change, wrong period/template/curriculum` |
| BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D5 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0056-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0056-R01-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued | D5 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0065-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0065-R02-AC-001: A client-generated PDF or incomplete renderer result cannot be issued` |
| BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering | D5 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0187-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0187-R01-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval | D5 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0188-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0188-R01-AC-001: Fail a recipient channel after valid issue and revoke another guardian before retrieval` |
| BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run | D5 | `BP-REPORT-CARD-ISSUE-001` | `BP-BLUEPRINT-0475-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0475-R01-AC-001: Correct grades during a report-card run` |
| BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts | D5 | `BP-REPORT-CARD-REISSUE-001` | `BP-REPORT-CARD-REISSUE-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-REPORT-CARD-REISSUE-AC-001: Supersession, revoked access, download loss and source correction retain both versions/receipts` |
| BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field | D5 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0056-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0056-R02-AC-001: Change a grade during rendering or add an unapproved rank/GPA field` |
| BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering | D5 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0187-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0187-R02-AC-001: Change source or fail midway through rendering` |
| BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run | D5 | `BP-REPORT-CARD-REISSUE-001` | `BP-BLUEPRINT-0475-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0475-R02-AC-001: Correct grades during a report-card run` |
| BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit | D5 | `BP-STATEMENT-VIEW-001` | `BP-STATEMENT-VIEW-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-STATEMENT-VIEW-AC-001: Complete stable cohort, row currency, source version, cap/estimate and authorization are explicit` |
| BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund | D5 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0248-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0248-R02-AC-001: Change an invoice policy and process a refund` |
| BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete | D5 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0249-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0249-R01-AC-001: A payer with settled, pending, disputed and indeterminate amounts receives a complete` |
| BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt | D5 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0267-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0267-R01-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency | D5 | `BP-STATEMENT-VIEW-001` | `BP-BLUEPRINT-0274-R03-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0274-R03-AC-001: A filtered paginated view and export for the same as-of cohort agree exactly by currency` |
| BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover | D5 | `BP-TRANSFER-INTERNAL-001` | `BP-TRANSFER-INTERNAL-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-TRANSFER-INTERNAL-AC-001: Independent source/destination authority, minimum disclosure, response loss, partial handover` |
| BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer | D5 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0051-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0051-R02-AC-001: Enrol a learner from an accepted offer` |
| BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority | D5 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0087-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0087-R02-AC-001: Move a learner or staff assignment across leaves with only source authority` |
| BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover | D5 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0206-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0206-R01-AC-001: Open a transfer request and query destination school before authorized handover` |
| BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry | D5 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0208-R01-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0208-R01-AC-001: Lose handover response, revoke consent/authority and retry` |
| BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist | D5 | `BP-TRANSFER-INTERNAL-001` | `BP-BLUEPRINT-0471-R02-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0471-R02-AC-001: Transfer a learner while debt and conduct records exist` |
| BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity | D5 | `BP-ACADEMIC-RESOURCE-VERSION-001` | `BP-ACADEMIC-RESOURCE-VERSION-AC-001` | `JEST-CASE backend/src/common/graph-record-boundaries-acceptance.spec.ts::acceptance: BP-ACADEMIC-RESOURCE-VERSION-AC-001: An authorized school editor records one resource identity/version with the selected capacity` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 31 from @features/feature-31-record-boundaries.md on branch `feature/31-record-boundaries`.

Use @features/anchors/BPA-RECORD-BOUNDARIES.json as the executable contract: every row is a test in the named file with the quoted case name; files outside a task's declared write paths are in `new_paths` (domain `*.record-boundary.spec.ts` files and the Flutter roster-conflict test) and must be created.
Order: policy helper (D2) -> shared primitives in backend/src/common (D3: idempotency, scope, complete-read, pagination, natural-key lock, money/currency, time) -> domain journeys in attendance, academic, enrollments, messages, grades, finance, students (D4) -> acceptance (D5; server-side replay semantics are proved with fixtures because the first profile is portal-only and online-only).
Rules: tenant AND leaf-school AND resource predicates on every query; versioned append-only history; no default-present; exact decimals as strings with ISO currency; verify `@db.Date` vs `@db.Timestamptz` on the correct model; soft-delete cascades only to active memberships; no arbitrary HTTP replay; no side-effect grants, invoices, messages or placements.
Regenerate OpenAPI/clients through the pinned scripts; canonical backend verification `run` then `check`; god-file caps apply; Flutter: FLUTTER_SUPPRESS_ANALYTICS=true.
Do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-RECORD-BOUNDARIES.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D4-BPA-RECORD-BOUNDARIES`: `apps/flutter/lib/core/offline/attendance_roster_conflict.dart`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-RECORD-BOUNDARIES.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] no code path writes a default-present mark; `attendance_unmarked_default_total` is 0 in all tests and the semgrep rule forbids such defaults
- [ ] committed attendance aggregates and report-card issues have no in-place update path (constraint and test), corrections append only
- [ ] each academic version kind has an exclusion constraint test (overlap) and a stale-edit test
- [ ] statements and exports prove no cross-currency sum and filtered view == export by currency
- [ ] sibling-school fixtures exist for every record kind and detect each removed predicate
- [ ] the onboarding prerequisite for `BP-ENROLMENT-CREATE-001` is decided and the enrolment anchors reference the chosen prerequisite

---

## Out of Scope

- Grade drafting, submission, approval, publication and correction: [BPA-ACADEMIC-PUBLICATION](feature-01-academic-publication.md).
- Fee items, invoices, manual settlement, allocation and corrections: [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md), [BPA-FINANCE-ADJUSTMENTS](feature-18-finance-adjustments.md).
- Message moderation, provider delivery, preferences, blocks and emergency authority: [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md), [BPB-PROVIDER-WEBHOOK-DELIVERY](feature-76-provider-webhook-delivery.md).
- Timetable drafting/publishing and room booking: [BPB-TERTIARY-TIMETABLE](feature-89-tertiary-timetable.md) and the school timetable rows (deferred in V1).
- Tertiary registration, attendance capture and decisions, TVET competency: [BPB-TERTIARY-REGISTRATION](feature-88-tertiary-registration.md), [BPB-TERTIARY-ATTENDANCE-CAPTURE](feature-85-tertiary-attendance-capture.md)/DECISIONS, [BPB-TVET-COMPETENCY](feature-91-tvet-competency.md).
- Admissions chain (application, decision, offer): [BPA-ADMISSIONS](feature-04-admissions.md); learner onboarding row: owner decision F-01.
- Offline queue, sync and conflict machinery: [BPB-API-SYNC](feature-57-api-sync.md), [BPA-TYPED-OFFLINE](feature-39-typed-offline.md); error envelope: feature 25.
- Grants and revocation: feature 30 [BPA-PRINCIPAL-CAPABILITIES](feature-30-principal-capabilities.md); audit atomicity and identifier contract: feature 26.
- Payment provider operations: [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md); progression, graduation and external transfer: [BPA-LEARNER-MEMBERSHIP](feature-22-learner-membership.md).

---

## Release Status

FIRST_SCHOOL_PORTAL_V1 is a DRAFT, unapproved proposal whose activation state is `NOT_LISTED`; "Proposed ENABLED" below means list A of that draft, never a live or approved operation.

| Row group | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence |
|---|---|---|
| Calendar, cohort, assignment, enrolment, attendance policy/session/commit/correct/projection, statement view | **Proposed ENABLED** in the DRAFT, unapproved profile (list A rows 15, 18, 19, 21, 23, 24, 26, 27, 28, 41); nothing is enabled until owner approval after the LB-06 subset review and the ADR-007 runtime envelope; attendance in the portal, online-only | Profile section 3A; OWNER-UX-001-Q2; LB-07-ATTENDANCE |
| Report card issue/reissue | Owner-decision candidates, disabled unless a term ends inside the observation window | Profile 3B; OWNER-EXPORT-001 |
| Message class/direct/group | Owner-decision candidates, **disabled** | Profile 3B; LB-07-COMMS |
| Internal transfer, debt write-off | **Disabled** (list C) | Profile 3C |
| Resource version, institution-model semantics, learner purpose partitioning | Full-scope rows outside the profile | Register |

**Waiting on owner decisions:** the first school and its attendance/academic/finance policy values (LB-04-FACTS, LB-07), onboarding row (F-01), report-card window (OWNER-EXPORT-001), signed receipts (LB-05, LB-10), ADR-007 envelope. **Post-launch:** native attendance with offline replay, guardian/learner screens, messaging, transfer, write-off, tertiary/TVET semantics.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-ACADEMIC-ASSIGNMENT-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 19; draft profile, not yet approved) |
| `BP-ACADEMIC-CALENDAR-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 15; draft profile, not yet approved) |
| `BP-ACADEMIC-COHORT-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 18; draft profile, not yet approved) |
| `BP-ATTENDANCE-COMMIT-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 26; draft profile, not yet approved) |
| `BP-ATTENDANCE-CORRECT-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 27; draft profile, not yet approved) |
| `BP-ATTENDANCE-POLICY-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 23; draft profile, not yet approved) |
| `BP-ATTENDANCE-PROJECTION-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 28; draft profile, not yet approved) |
| `BP-ATTENDANCE-SESSION-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 24; draft profile, not yet approved) |
| `BP-BLUEPRINT-0049-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-DEBT-WRITEOFF-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Disabled (list C) |
| `BP-ENROLMENT-CREATE-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 21; draft profile, not yet approved) |
| `BP-INSTITUTION-MODEL-SEMANTICS-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-MESSAGE-CLASS-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Owner-decision candidate (list B), disabled unless the packet enables it |
| `BP-MESSAGE-DIRECT-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | disabled in V1 per OWNER-COMMS-001; refusal and guards proved (`backend/src/record-boundaries/messages/FR-027.v1-disabled-guards.spec.ts`, `backend/src/record-boundaries/messages/message-v1-release-gate.spec.ts`); built and enabled: NOT_PROVEN |
| `BP-MESSAGE-GROUP-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | disabled in V1 per OWNER-COMMS-001; refusal and guards proved (`backend/src/record-boundaries/messages/FR-029.v1-disabled-refusal.spec.ts`, `backend/src/record-boundaries/messages/message-v1-release-gate.spec.ts`); built and enabled: NOT_PROVEN |
| `BP-REPORT-CARD-ISSUE-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Owner-decision candidate (list B), disabled unless the packet enables it |
| `BP-REPORT-CARD-REISSUE-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Owner-decision candidate (list B), disabled unless the packet enables it |
| `BP-STATEMENT-VIEW-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed ENABLED (list A row 41; draft profile, not yet approved) |
| `BP-TRANSFER-INTERNAL-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Disabled (list C) |
| `BP-ACADEMIC-RESOURCE-VERSION-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |

**Activation blockers from the register (generated).** 19 of the 20 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence: 90 PRODUCT_SPEC acceptance entries across 20 requirements; 51 `ACCEPTED` Blueprint candidates; owner decisions LB-07-ACADEMIC/ATTENDANCE/FINANCE/COMMS, OWNER-UX-001-Q2, LB-06-F16, LB-06-F01 (onboarding); FIRST_SCHOOL_PORTAL_V1 list A rows 15-28 and 41; UX_SPEC attendance patterns; the recurring correctness invariants in CLAUDE.md. Limits stated: school policy values are pending; the onboarding prerequisite is an open spec gap; declared write paths cover only shared primitives.

**Falsifiers (evidence that would prove this specification wrong):**

- A learner is ever marked present without a deliberate mark, or a committed aggregate/receipt/report card is updated in place.
- Retrying a commit under distinct request ids yields two aggregates or two effect ids, or a stale roster overwrites another teacher.
- A sibling-school fixture reads or writes another school's record after any predicate is removed without the test failing.
- A statement or export sums across currencies or omits an obligation because of paging.
- The school's real attendance practice cannot be expressed with deliberate marking and complete registers (LB-07-ATTENDANCE reversal condition).

### 2. Implementation conformance

Chain, kept whole for every one of the 90 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-RECORD-BOUNDARIES` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-RECORD-BOUNDARIES.json`; learning may change this contract only before the zero anchor.

Detection: default-present, in-place-update, orphan, mixed-currency and missing-audit alerts (all zero), roster-conflict and headroom-conflict metrics. Containment: per-operation flags; reads of committed history stay available when a write is disabled; tenant restriction by the operator. Reversal: report-only constraints during migration; append-only history means rollback is a new version, never a delete.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Common primitives, domain journeys (attendance, academic, enrolment, statements; later messaging, report cards, transfer, write-off) and migrations are merged; enabled rows behind the ADR-007 envelope. |
| VERIFIED | All 90 acceptance entries x D2-D5 anchors pass with revert/restore proofs; sibling-school fixtures and the Flutter roster-conflict test pass (the device lane is the later-profile proof). |
| CODE-CONVERGED | Engineering-graph `next` reports no open node for the feature; semgrep ratchet shows no default-present, float-money or unscoped-query regressions. The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-RECORD-BOUNDARIES.json`; no weakened or deleted anchor. |
| RELEASE-READY | School policy values signed off (LB-07), onboarding prerequisite decided, PROFILE-R1/R2 and TRUST receipts signed, UX and accessibility evidence on the school's devices (LB-24). |
| PRODUCTION-COMPLETE | Controlled-release observation window with real attendance, enrolment and statements: zero default-present writes, zero in-place edits, zero cross-school disclosures, parallel paper registers reconcile; follow-up owners named for every deferred row. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- School (via owner): written attendance rules and academic/finance policy values (LB-07; attendance by 2026-11-13).
- Owner/independent reviewer: onboarding row for existing learners (F-01 Path 1, J-C25).
- Owner: whether report cards are enabled in the observation window (OWNER-EXPORT-001).
- Counsel (LB-08): attendance/message retention and suppression threshold.
- Engineering lead: install the candidate catalogue rebind on `feature/catalogue-rebind-2026-10-09`, effective only once installed with graph package 1d (domain-module tests on D4, D4 declared `CANONICAL-MULTISURFACE-V1` for its native roster-conflict case); fix the stale Flutter "all present by default" comment and audit the native flow.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Catalogue rows of 2026-12-31 (PROVISIONAL, ledger BM-296)

- `POST /api/v1/classes` (`classes.class.create`, pending id `BP-SCHOOL-CLASS-CREATE-001`) and `GET /api/v1/academic-publication/grades/review-queue` (`publication.grade.review_queue.read`, pending id `BP-GRADE-REVIEW-QUEUE-READ-001`) are in the operation catalogue and on no release list, so a release-restricted runtime refuses both until the owner's cells exist. `POST /api/v1/classes` MUST require a UUID `intent_id` and an `Idempotency-Key` header and use the shared idempotency store (no new table). The portal sends one intent per filled form and keeps it until the create has succeeded.
  - **AS-CI1**: the same intent and content get the stored answer and one class exists.
  - **AS-CI2**: the same intent with other content is refused with 409.
  - **AS-CI3**: two requests at the same time create one class.
  - **AS-CI4**: the intent is bound to tenant, school and caller: another caller or school gets 409, never the stored class.
  - **AS-CI5**: a create with no intent or no key is refused with 400.
  - **AS-CI6** (portal): a retry of the same form keeps its intent; a changed form or a new create after success gets a new one.
  A create whose outcome was not recorded answers 409 to the same intent (shared store behaviour); the person confirms in the class list before trying again.

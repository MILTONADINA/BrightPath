# LMS lessons for BrightPath (Canvas, Blackboard) — 2026-10-09

## Scope and caveats

- This is research only. Canvas LMS is AGPL-3.0, so I used its public API docs and guides. No Canvas code or long text was copied. Blackboard is proprietary, so I used only public documentation (help.anthology.com, developer.anthology.com).
- Every lesson below is already adjusted by an independent check against the draft release profile `FIRST_SCHOOL_PORTAL_V1`, the owner decisions, `PRODUCT_SPEC`, ADR-005/006/007 and CLAUDE.md. Where the check disagreed with the original lesson, the adjusted version is what appears here.
- "Estimated time saved" figures are rough engineering guesses. The checker called many of them unsourced, so do not use them for planning. Where the checker said to drop an estimate, the entry says "none counted".
- The owner decisions are marked as made by the Claude Code session under the owner's delegation. They are not owner-approved until the owner signs receipts. `FIRST_SCHOOL_PORTAL_V1` is still a draft.
- Several vendor claims came from search summaries or university pages, because Blackboard help pages redirect and some Canvas community pages returned 404. Re-verify on primary pages before citing any of them in an ADR or the customer agreement. These claims are flagged in the pitfalls section.

---

## 1. Authorization, grants, invitations

### 1.1 Explicit scope on every grant, plus a read of where an effective permission came from
- **What they do.** Canvas stores each role permission as a small record: enabled, locked, applies to self, applies to descendants, readonly (an ancestor locked it) and explicit (set here or inherited). It also returns the default that would apply if the role set nothing. At least one of self and descendants must stay on, so a grant never applies to nothing. Blackboard separates system, institution and course roles, and lets a system role apply globally or within a named domain.
- **Target.** OWNER-GRANT-001, BP-GRANT-ISSUE-001, ADR-006 points 5 and 9, BP-AUDIT-SEARCH-001, the LB-21 isolation proof.
- **Recommendation.**
  - Make the scope kind a closed enum with a database check per kind.
    - SCHOOL has a non-null tenant and a non-null leaf organization.
    - PLATFORM is the operator class, with both null.
    - Create TENANT only when a release profile needs it.
    - Null never means "wider".
  - Enforce "same tenant, not a group root" with a composite foreign key or trigger, with a negative test per SCHOOL-SCOPE-AC-002.
  - Do not build applies-to-descendants. ADR-006 point 9 requires a new ADR for any cascade.
  - Treat "effective grants for principal P" as a governed, catalogued, read-only operation. Either fold it into the BP-GRANT-ISSUE/REVOKE acceptance surface or register it through the governed-edit route.
    - A school administrator sees only their own leaf. The operator sees only administrator-path grants.
    - Return the grantor as a pseudonymous id unless the LB-08 matrix allows names.
    - Paginate at 100 or fewer.
    - Until it is approved, use it only as a test-time and evidence query for LB-20 and LB-21.
  - Do not confuse the grant's scope kind with ADR-007's profile scope kind.
- **Estimated time saved.** About 2-4 days of schema and API design iteration (guess).
- **Sources.** https://canvas.instructure.com/doc/api/roles.html ; https://help.blackboard.com/Learn/Administrator/Hosting/User_Management/Roles_and_Privileges ; ADR-006 points 5 and 9.

### 1.2 Delegation ceiling as data the grantee cannot override, with a loud denial
- **What they do.** Canvas lets a role lock a permission so sub-accounts cannot override it. If an ancestor locked it, a value sent on create or update is silently ignored. Blackboard lets only a full system administrator widen a system role.
- **Target.** OWNER-GRANT-001 Option A, BP-GRANT-ISSUE-AC-001, BP-INVITATION-ISSUE-001, BP-INVITATION-ACCEPT-AC-001, OWNER-INVITE-001, LB-06-F08.
- **Recommendation.**
  - Keep one shared ceiling service. It is called by invite issue, invite accept, grant issue and grant revoke.
  - Back it with a code-defined table versioned with the build. Do not make it runtime-editable, because that would be a role editor and ADR-007 makes the catalogue build-time.
  - Evaluate the ceiling at issue time and again inside the accept transaction, against the inviter's current standing.
  - Return a stable reason code such as CEILING_EXCEEDED to authenticated administrators and operators on issue. This is the opposite of Canvas's silent ignore.
  - On invitation accept, return one generic refusal to the invitee and put the specific reason only in the audit fact. The spec requires this, and a distinct reason would leak the inviter's standing.
  - Require purpose-bound step-up (password plus TOTP, 15 minutes) on every authority-changing call.
  - Add the new error code to `openapi.json` and regenerate both client projections through the pinned scripts.
  - Add one negative test per locked cell: administrator grants administrator, administrator grants operator, self-grant, stale grantor, sibling-school scope.
- **Estimated time saved.** About 1-3 days, mostly by avoiding audit rounds on endpoints that each carry their own ceiling logic (guess).
- **Sources.** https://canvas.instructure.com/doc/api/roles.html ; https://help.blackboard.com/he/node/29441 (via search summary).

### 1.3 Closed, immutable role catalogue in release 1
- **What they do.** Both platforms allow custom roles and both suffer drift. In Canvas, deactivating a custom role leaves existing holders with their permissions. In Blackboard, roles copied from Instructor or TA keep inherited privileges the UI cannot remove, and renaming changes only the label.
- **Target.** OWNER-GRANT-001 Option A (five roles), BP-GRANT-NARROW-001 (disabled), BP-REVOCATION-001, BP-BLUEPRINT-0096-R01-AC-001, LB-21.
- **Recommendation.**
  - Ship the five roles as code-defined templates versioned with the release profile.
  - Allow no tenant-defined roles, no role editor and no in-place edit of a role's capability set.
  - Make a grant row immutable except for its end state (revoked_at, revoked_by, reason code), and record the template version on each grant. Narrowing is revoke plus re-issue.
  - Back "revocation takes effect at the next protected boundary" with a durable authority-generation check read on every protected request, not an in-process cache. Prove it with a two-instance revoke-then-use test.
  - Remove the existing drift: today `platform_admin` sits in role-label allow-lists in content authorization (`assessment-ownership.ts`, `assessment-read.helper.ts`). Add an LB-21 case that the operator is denied every school-content operation.
- **Estimated time saved.** Avoids a role-editor UI, validation and per-tenant test matrix. No figure counted, because the checker found the original estimate unsourced.
- **Sources.** https://canvas.instructure.com/doc/api/roles.html ; https://help.anthology.com/blackboard/administrator/en/user-management/roles-and-privileges/course-and-organization-roles.html.

### 1.4 Separation of duties: additive role unions make deny unreliable, so check at the transition
- **What they do.** Blackboard states that a user with several roles receives every privilege from all of them, so an exclusion in one role does not help. Canvas admin guides warn that two roles in one course can cause errors.
- **Target.** OWNER-GRANT-001, BP-GRANT-ISSUE-AC-001 ("conflicting duty"), LB-07, GRADE-APPROVE, FIN-CORRECTION.
- **Recommendation.**
  - Layer 2 is mandatory and already decided. At every guarded transition, the backend compares the acting principal with the principal on the earlier step of the same record and rejects equality regardless of roles.
    - It covers fee-version publication, finance corrections, grade approval, moderation and publication.
    - Prove it with a test that inserts both grants directly in the database.
  - Layer 1 is a grant-time conflict matrix.
    - Build the mechanism: a small versioned table of incompatible capability pairs, evaluated deny-wins within one tenant and school.
    - Leave the rows empty or marked PENDING-LB-07 until the school's written policy supplies them. Do not hard-code a preparer/approver ban, because that would invent school policy.
  - Test the "second role" through grant-issue to an existing principal. A second invitation cannot happen, because an address that already has an account is refused.
- **Estimated time saved.** About 2-3 days of design iteration. The larger value is avoiding a finance-integrity finding (guess).
- **Sources.** https://help.blackboard.com/Learn/Administrator/Hosting/User_Management/Roles_and_Privileges ; https://self-hosting.blackboard.com/Learn/Administrator/Hosting/Security/Key_Security_Features/Access_Control.html.

### 1.5 Management authority does not cascade down the tree
- **What they do.** Blackboard's institutional hierarchy attaches node administrators to each node. Management privileges are not inherited by child nodes, while reporting is. Canvas permissions flow down the account tree, and the docs and community disagree on exceptions such as "act as".
- **Target.** ADR-006 points 2, 3, 5, 7, 9, SCHOOL-SCOPE-AC-003 and AC-008, BP-AUTHORITY-AC-002, LB-21.
- **Recommendation.**
  - Adopt the conclusion, not a new list. ADR-006 is already the right analogue.
  - For the future nesting ADR, record three points:
    - Management attaches per node and does not cascade.
    - Reporting is a separate capability.
    - Class scope stays a resource predicate, tied to the teacher assignment, not a third tree level.
  - Spend release-1 effort on LB-21 evidence: a two-sibling-leaf matrix proving a leaf-A grant fails every operation on leaf B, that a null or caller-supplied scope never widens, and that the operator is denied all school content.
  - Do not add a "never tenant-wide" capability list speculatively. Release 1 has no tenant-wide role. If a TENANT kind is ever created, make that list a closed catalogue class with independent review at that time.
- **Estimated time saved.** Avoids reopening ADR-006. No figure counted.
- **Sources.** https://help.blackboard.com/Learn/Administrator/Hosting/Tools_Management/Institutional_Hierarchy_for_Community_Engagement/Administering_Institutional_Hierarchy (search summary only) ; ADR-006.

### 1.6 Invitation and grant lifecycle as a closed state machine
- **What they do.** A Canvas enrolment is one record: user, role, course, optional section, state, start and end dates. It defaults to "invited" and `notify` defaults to false. A section limiter narrows the same role to a resource set. Self-enrolment forces active. Blackboard records the data source of each membership and has privileges controlling who can change source-owned memberships.
- **Target.** BP-GRANT-ISSUE/REVOKE-001, BP-INVITATION-ISSUE/ACCEPT/REVOKE-001, BP-ACADEMIC-ASSIGNMENT-001, OWNER-INVITE-001, BP-INVITATION-REVOKE-AC-001.
- **Recommendation.** Model two records, not one.
  - **Invitation.** States are PENDING, ACCEPTED, REVOKED and EXPIRED, with expiry derived from the fixed 72-hour deadline. It holds the hashed token, the bound email, tenant, school and an immutable snapshot of the intended grant.
  - **Grant.** States are ACTIVE and REVOKED only. It carries effective_from and effective_to, scope kind, resource predicate (for teachers, the assigned cohort and subject ids), grantor id, ceiling and template versions, and a source column with OPERATOR_BOOTSTRAP, INVITATION or DIRECT_ISSUE.
  - The caller never supplies state. Only the server-side issue operation or the accept transaction creates a grant.
  - Accept runs in one transaction: re-check token, expiry, ceiling and conflict matrix, then create the grant and mark the invitation ACCEPTED. A revoke/accept race resolves to one ordered outcome.
  - Send email after commit through the single mail operation. A send failure must not change authorization state. There are no grant-issue emails in release 1.
  - Do not add a SUSPENDED state, an IMPORT source or a stored EXPIRED state.
  - Do not weaken the decided token rules in OWNER-INVITE-001 and LB-06-F08.
- **Estimated time saved.** About 3-5 days of state-machine design, and the transitions copy straight into acceptance tests (guess).
- **Sources.** https://canvas.instructure.com/doc/api/enrollments.html ; https://help.anthology.com/blackboard/administrator/en/user-management/roles-and-privileges/course-and-organization-roles.html.

### 1.7 Guardian link as a separate relationship entity (build nothing in release 1)
- **What they do.** Canvas keeps observer links apart from course roles. A link needs proof from the student (their credentials or a student-generated pairing code that expires), is restricted to a root account, and admin-side observer permissions are separate.
- **Target.** BP-GUARDIAN-LINK-001 and its siblings (payer, sponsor, pickup, emergency contact, comms recipient), OWNER-INVITE-001 Option C, RBAC.md.
- **Recommendation.** Keep every guardian row disabled and build nothing. Record these constraints for a later profile.
  - One relationship type per purpose, each independently narrowable and revocable.
  - Each link carries tenant, leaf school, learner, principal, effective interval, a versioned state with dispute history, and the vouching staff actor.
  - A link is never a grant or a role.
  - Creation needs authority evidence from the school, not email or code possession. Contact-address possession is not identity proof.
  - Do not copy Canvas's student-generated code flow: pre-primary and primary learners have no accounts.
  - Any pairing code is single-use, hashed at rest, short-lived and bound to the learner and school.
  - Reads need both the relationship and the capability.
- **Estimated time saved.** Avoids rework if guardians had been modelled as roles. None counted.
- **Sources.** https://canvas.instructure.com/doc/api/user_observees.html ; https://canvas.instructure.com/doc/api/enrollments.html.

---

## 2. Roster onboarding and enrolment

These lessons apply to the paste-in batch of up to 1,500 items in LB-06-F01. F01 forbids file upload, so only the mechanisms carry over, not SIS CSV.

### 2.1 Upsert by key, omission never withdraws, no Complete-Refresh mode
- **What they do.** Canvas tags imports with a stable data-set identifier and diffs against the last successful import. Changed rows update, identical rows are skipped and missing rows are marked removed unless deletes are skipped. Blackboard's "Store" mode adds or updates only, and its "Complete Refresh" also disables missing records, so Blackboard hides it behind an advanced option.
- **Target.** LB-06-F01, BP-LEARNER-ONBOARD-BATCH-001, BP-PROGRESSION-WITHDRAW-001, BP-IDENTIFIER-CONTRACT-001, J-C25.
- **Recommendation.**
  - Make the batch "insert-or-reconcile by key, never delete".
    - Look up each row by (tenant, leaf, learner number) against current state.
    - New learners are created, identical rows are no-change, and a learner missing from a later paste has no effect.
    - Withdrawal stays an explicit act.
  - Use a fresh intent_id for each re-paste. Retrying the same paste with the same intent_id returns the same effect set.
  - Do not add a roster-set identifier. It collides with the idempotency binding in PRODUCT_SPEC section 3.
  - Do not build a prior-paste diff baseline. Canvas's own pitfall is that a diff is blind to out-of-band edits.
  - Optional and non-destructive: the preview shows how many active learners are absent from the paste, to catch a truncated paste.
  - Ask the J-C25 reviewer to say exactly which fields "reconcile" may change (see 2.2).
- **Estimated time saved.** A school that finds a typo after a 1,500-row paste can re-submit instead of hand-fixing rows. The alternative is up to 1,500 single-record calls. No days figure counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/sis/file.sis_csv ; https://developerdocs.instructure.com/services/canvas/resources/sis_imports ; https://help.anthology.com/blackboard/administrator/en/integrations/student-information-system--sis-/snapshot-flat-file.html.

### 2.2 Per-row preview outcomes in a shared vocabulary
- **What they do.** Blackboard configures insert and update behaviour per object type and recommends a Testing status. Canvas reports per-object statistics and gives row errors in a downloadable file.
- **Target.** F01 constraint 2 (no-effect validation pass), BP-ENROLMENT-CREATE-001, BP-RIGHTS-CORRECT-001 (disabled), LB-09 catalogue freeze (2026-10-24), LB-34.
- **Recommendation.**
  - Return outcomes separately for the learner and the enrolment.
    - Learner: create, no-change, conflict, invalid.
    - Enrolment: create, no-change, conflict, invalid. A different active cohort is a conflict, because a class change is withdraw then re-enrol.
  - Add an "update" outcome only if the J-C25 reviewer rules it in, limited to descriptive fields and never to learner number, school, period or cohort. The alternative is to leave typo correction outside the batch and report a differing name as a conflict. The reviewer should rule on this once.
  - A name-only match is never a merge. Report it as a conflict or a new-learner warning.
  - Show a summary and a paginated in-screen list of 100 per page. No file download, because exports are barred.
  - The commit re-validates against current state and adds "changed since preview".
  - Give the validation pass its own catalogue_operation_id before the 2026-10-24 freeze, and its own rate limit.
- **Estimated time saved.** Avoids trial-and-error on a 1,500-row commit that partly fails. No days figure counted.
- **Sources.** https://help.anthology.com/blackboard/administrator/en/integrations/student-information-system--sis-/snapshot-flat-file/snapshot-flat-file-integration-configuration.html ; https://developerdocs.instructure.com/services/canvas/resources/sis_imports.

### 2.3 The batch as a persisted, restartable record
- **What they do.** A Canvas SIS import is an object with workflow states, progress, counts and errors. It can be aborted, and restore data is kept for 30 days. Blackboard gives every feed run a reference code that fetches its log.
- **Target.** F01 ("idempotent and restartable", "per-item outcome list"), LB-06-F09, BP-OPS-SIGNAL-001, LB-08, BP-AUDIT-WRITE-001, BP-GLOBAL-AC-004.
- **Recommendation.**
  - Persist one batch record keyed by (tenant, leaf, intent_id). It holds state (validated, committing, completed, completed with exceptions, failed), counts, actor, timestamps and a per-item outcome list keyed by row number and learner number.
  - Each item creates the learner and the membership in one transaction. A crash at item 900 resumes at the first item without an outcome.
  - Run the commit in bounded chunks. The backend limit is `maxDuration` 300, so one batch-wide transaction is not an option.
  - Hold staged row values only until completion, then purge them. LB-08 sets the retention.
  - Outcomes are readable only by that school's administrator, paginated, with no export. The operator sees only redacted signals (batch id, state class, counts, error codes).
  - Reuse the validate/preflight/idempotency/recovery helpers in `backend/src/import`, but strip payload echoing, the staff entity and the file name.
  - Batch undo is a deliberate non-goal. The remedy is per-learner withdraw then re-enrol.
  - Ask J-C25 whether audit is per item or per batch plus outcomes. Keep the batch id out of metric labels.
- **Estimated time saved.** Avoids a custom recovery path later and lets one person diagnose a failed onboarding from one record. No days figure counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/resources/sis_imports ; https://help.blackboard.com/he/Learn/Administrator/SaaS/Integrations/Student_Information_System/SIS_Integration_Admin/Managing_SIS_Integrations.

### 2.4 Check dependencies per item and refuse cleanly
- **What they do.** Canvas and Blackboard both require parents, users and courses to exist before memberships, and report a row with a missing reference as an error without failing the whole import.
- **Target.** F01, BP-ENROLMENT-CREATE-001, BP-ACADEMIC-COHORT-001, BP-ACADEMIC-CALENDAR-001, BP-TENANT-PROVISION-001, LB-22.
- **Recommendation.**
  - Validate for every row that the period exists, the cohort exists in that period inside the caller's leaf, the cohort is open and has capacity, and the learner status permits a membership.
  - Return per-item refusals: unknown cohort, unknown period, cohort full, status does not permit.
  - Only rows that validated clean are committed. The administrator fixes the excluded rows and re-pastes them.
  - The commit is item-atomic, chunked and restartable, never all-or-nothing across the batch.
  - Do not have LB-19 provisioning create periods and cohorts. BP-TENANT-PROVISION-001 creates only the tenant, root-as-leaf school, principal and bootstrap grant, and an operator creating academic content would blur the operator/content line. The LB-22 school journey creates the calendar and cohorts before the onboarding screen, which refuses with a plain message if none exist.
- **Estimated time saved.** Avoids repeated "upload, fail on row 700, fix, upload" cycles. No days figure counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/sis/file.sis_csv ; https://help.anthology.com/blackboard/administrator/en/integrations/student-information-system--sis-/snapshot-flat-file/snapshot-flat-file-data-format.html.

### 2.5 Stable school-issued learner number as the key
- **What they do.** Canvas treats SIS ids as immutable and unique within a root account, with renames through a separate explicit step. Blackboard keys records by an external key tied to a data source and advises against changing the batch prefix.
- **Target.** F01 constraint 2, BP-BLUEPRINT-0547, LB-07, ADR-006 point 5.
- **Recommendation.**
  - The key is (tenant, leaf, learner number), enforced by a database constraint plus an explicit backend predicate on the server-derived scope.
  - Treat the number as an opaque string. Preserve leading zeros and diacritics, apply defined Unicode normalization, trim whitespace and cap the length.
  - Show the normalized key in the preview, because pasting from a spreadsheet loses leading zeros.
  - Do not store a numbering scheme at provisioning. Add a format check only as an LB-07 policy value.
  - A learner number change is a separate reviewed correction. None is enabled today, so list that as a gap.
  - The number never authenticates or grants access. No credential or identity data enters the batch.
  - Ask the J-C25 reviewer to confirm that school-issued legacy numbers are allowed, and that BP-BLUEPRINT-0547 governs only numbers BrightPath later allocates.
- **Estimated time saved.** Avoids duplicate-learner clean-up when two rows spell a name differently. None counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/sis/file.sis_csv ; https://help.anthology.com/blackboard/administrator/en/integrations/student-information-system--sis-/snapshot-flat-file/snapshot-flat-file-integration-configuration.html.

### 2.6 Small enrolment state set, with "ended" distinct from "deleted"
- **What they do.** Canvas has five or more enrolment statuses and defaults API removal to "conclude", not delete. Blackboard defaults to disable rather than purge.
- **Target.** BP-ENROLMENT-CREATE-001, BP-PROGRESSION-WITHDRAW-001, BP-PROGRESSION-REENTER-001 (not in list A), BP-ACADEMIC-CALENDAR-001.
- **Recommendation.**
  - Release-1 states are active and ended only. "Ended" carries an effective time and reason and comes only from BP-PROGRESSION-WITHDRAW-001. Attendance, grade and finance history is retained.
  - The batch creates only active memberships.
  - A mistaken enrolment or class change is withdraw then re-enrol. The reviewer must confirm that the ENROLMENT-CREATE prerequisite text covers this and that the no-duplicate-effective-membership rule still holds.
  - There is no hard delete anywhere in the path.
  - Do not add on-hold, completed or deleted_last_completed. "Completed" only arrives when graduation is enabled in a later profile.
  - Period dates live on the period, not on each enrolment.
- **Estimated time saved.** Avoids designing a status matrix and its permission and report effects. None counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/resources/enrollments ; https://developerdocs.instructure.com/services/canvas/sis/file.sis_csv.

---

## 3. Grading and academic policy

Constraint across this section: OWNER-ACADEMIC-001 says no scale, rounding rule, pass mark or weight is ever invented. The school's written policy (due 2026-11-06 under Option C, or the eight grade rows leave the profile) is the only input. Add the new questions below to the LB-07 questionnaire.

### 3.1 Grading scales as immutable, versioned lower-bound tables
- **What they do.** Canvas stores a scale as an ordered list of labels with lower bounds. Once used, only the title can be edited. Blackboard converts points to a percentage, looks up the band (lower bound inclusive) and makes only unused schemas deletable. Changing the institution default does not reach existing courses.
- **Target.** LB-07, BP-ASSESSMENT-POLICY-001 and -AC-001, BP-BLUEPRINT-0580-AC-001, BP-BLUEPRINT-0581-AC-001.
- **Recommendation.**
  - Put the scale inside the immutable assessment-policy version, with a mandatory unit (closed enum: percent, raw marks, points), an explicit scale maximum, exact decimal strings in OpenAPI, and label plus optional descriptor.
  - No grade-point field, because GPA is out of the first-school profile.
  - No edit after publish. Supersede instead. Every grade version stores its policy_version_id.
  - Add an explicit "fractional-mark placement" value taken from the school's written scale, because a scale written as "80-89 / 90-100" does not say where 89.5 falls.
  - Drop any "default template" idea.
  - Predicate tenant and leaf on every backend query.
  - Treat the existing `grading_systems` model as legacy (it has a unique system type, `is_default`, mutable JSON ranges and no leaf), to be retired for the enabled path.
- **Estimated time saved.** Removes the "why did last term's grade change" defect class. No days figure counted.
- **Sources.** https://canvas.instructure.com/doc/api/grading_standards.html ; https://help.anthology.com/blackboard/instructor/en/grading/grading-setup/grading-schemas.html.

### 3.2 Rounding as an explicit stored policy value
- **What they do.** Neither vendor exposes a rounding rule. Canvas shows one decimal and holds two, and teachers shift scale boundaries (for example 89.5%) to emulate rounding.
- **Target.** LB-07, BP-BLUEPRINT-0175-R01-AC-001, BP-BLUEPRINT-0176-R01-AC-001, BP-BLUEPRINT-0580-AC-001.
- **Recommendation.**
  - Persist both the exact unrounded value and the policy-rounded value on every computed result. Display the value the scale lookup used. Recompute only on the server.
  - Mode, decimals and the stage it applies at (per component, per subtotal or final only) are required policy fields. The engine accepts a closed set, but there is no default. The school's written policy chooses, and "none" is allowed.
  - Add to LB-07: "Does the school round before or after applying the scale, at which stage, to how many decimals, and how is a mark between two written bands treated?"
  - Ship golden vectors at band boundaries, with integer and fractional inputs.
  - Fix the existing storage: the `grades` model has `marks_obtained` Decimal(6,2), integer `max_marks` and a DB-generated percentage Decimal(5,2). That is a hidden rounding stage. Use exact decimals that do not round on write, or compute in the service.
- **Estimated time saved.** Avoids discovering the timing ambiguity during the pilot. None counted.
- **Sources.** https://support.eclass.ualberta.ca/Knowledgebase/Article/View/625/55/rounding-grades-up-in-canvas ; https://help.anthology.com/blackboard/instructor/en/grading/grading-setup/grading-schemas.html.

### 3.3 Weighted components now, drop rules deferred, null handling specified
- **What they do.** Canvas assignment groups have weights and optional drop-lowest/highest rules, but the order of operations is undocumented and community-explained. Blackboard has categories, calculation rules and a toggle between running and absolute totals.
- **Target.** LB-07, BP-ASSESSMENT-DEFINE-AC-001, BP-ASSESSMENT-POLICY-AC-001, BP-BLUEPRINT-0174-R01/R02-AC-001, 0175-R01-AC-001, BP-GRADE-BULK-DRAFT-AC-001.
- **Recommendation.**
  - Ship weighted components with exact-decimal weights. The policy version rejects a set that does not sum to the school's stated total, with no silent normalization.
  - Do not add drop-rule columns now. Add the LB-07 question "does the written policy drop any scores, and by what exact rule?" and specify the algorithm with test vectors only if the answer is yes.
  - "Ungraded" is a set of distinct statuses (unentered, absent, exempt, accommodated, not assessed). They are excluded and flagged, never zero. "Counts as zero" is only an explicit school rule.
  - A "running vs final" view is a labelled projection and never the official published grade.
  - Predicate tenant and leaf everywhere. The existing `assessments.weight` Decimal(5,2) has no sum validation and no leaf.
- **Estimated time saved.** Skipping drop rules in v1 avoids that logic and its test matrix. None counted.
- **Sources.** https://canvas.instructure.com/doc/api/assignment_groups.html ; https://community.canvaslms.com/t5/Archived-Questions/ARCHIVED-How-does-drop-lowest-grade-work/m-p/426232.

### 3.4 Late and missing treatment kept out of the entered mark
- **What they do.** Canvas has a course-level late policy and records status, seconds late and points deducted beside the raw score. Turning on a late deduction recalculates previously graded late work, while the missing policy does not.
- **Target.** LB-07, BP-BLUEPRINT-0174-R01/R02-AC-001, BP-ASSESSMENT-POLICY-AC-001, BP-BLUEPRINT-0635-AC-001 (principle only), BP-GLOBAL-AC-006, BP-BLUEPRINT-0180-R01-AC-001.
- **Recommendation.**
  - No automatic late or missing deductions in V1. Marks are teacher-entered.
  - Add one LB-07 value, "treatment of an unmarked, absent or late assessment", with no default. The policy must contain the answer, including "none".
  - Do not add a raw/adjustment/final field until a school's written policy needs it.
  - Policy changes never recompute published grades. In-flight drafts conflict through compare-and-set.
  - Dates are school-local.
  - If the treatment is numeric, keep the status visible and show the contribution as policy-derived, never as an entered 0.
- **Estimated time saved.** Avoids scheduler, interval and retroactivity logic. None counted.
- **Sources.** https://canvas.instructure.com/doc/api/late_policy.html ; https://canvas.instructure.com/doc/api/submissions.html.

### 3.5 Publication as one explicit event
- **What they do.** Canvas separates grading from posting, with a post policy (automatic or manual) plus a separate "hide grades" action. Overlapping controls confuse instructors. Blackboard posts per assessment, and secondary sources say a posted grade cannot be unposted.
- **Target.** BP-GRADE-PUBLISH-001, BP-GRADE-WITHDRAW-001, BP-GRADE-PUBLISH-AC-001, BP-GRADE-LIFECYCLE-AC-001, OWNER-ACADEMIC-001, LB-22.
- **Recommendation.**
  - Publish is one recorded event on one approved grade version, carrying actor, capability, time and policy_version_id. There is no automatic posting and no hide/mute switch.
  - Retraction is BP-GRADE-WITHDRAW-001, which removes the grade from the current projection and keeps history.
  - Implement the state machine on the server (draft, submitted, [moderated], approved, published, withdrawn, with correction as a new version). Publish one grade-state enum in OpenAPI so the portal never derives visibility from a boolean.
  - Migrate away from `assessments.is_published` and the free-text `workflow_status` on the enabled path.
  - Define the staff audience by capability plus subject/cohort assignment. Keep a single STAFF audience class until a new profile adds others. Do not add dormant learner or guardian values or routes.
- **Estimated time saved.** Avoids reconciling a policy-plus-hide pair later. None counted.
- **Sources.** https://www.usu.edu/teach/help-topics/canvas/grade-post-policy-vs-hiding ; https://lta.shu.ac.uk/support/guides/blackboard-ultra-guides/assessment-and-feedback/posting-grades.

### 3.6 Review stages with append-only versions and one final authority
- **What they do.** Canvas moderated grading has provisional grades from several markers, and only the designated final grader chooses one. Publishing is irreversible. Blackboard delegated grading keeps grades provisional with a "needs reconciling" queue.
- **Target.** LB-07, BP-GRADE-SUBMIT/MODERATE/APPROVE-001 and ACs, BP-BLUEPRINT-0179-R01-AC-001, 0180-R01-AC-001, 0474, OWNER-GRANT-001, ADR-007 section 3.
- **Recommendation.**
  - Use a fixed server-side state machine. The policy version chooses only whether the optional moderate stage is required, and only if the school has that stage and BP-GRADE-MODERATE-001 is enabled.
  - These are hard invariants, not policy flags: the author is not the approver, approval is refused through any other held role, and a stale base, assessment, assignment or policy refuses approval. Relaxing any of them is a reviewed profile change.
  - Policy cannot create operations. ADR-007 requires each authorizable effect to have its own catalogue operation.
  - Model each grade as append-only version rows and each stage decision as an append-only event. The "current" version is a projection.
  - Skip multi-marker comparison and anonymity UI.
  - The existing `grades` table is one mutable row with no versions and no leaf, so it needs replacing on this path.
- **Estimated time saved.** Prevents rewriting the approval flow when the school's real stages arrive. None counted.
- **Sources.** https://canvas.instructure.com/doc/api/moderated_grading.html ; https://www.niu.edu/blackBoard/tutorials/parallel-grading-ultra.shtml.

### 3.7 Grade-change audit: link, don't copy
- **What they do.** Canvas's grade-change audit stores before and after grade, grader, request id and submission version, queryable by assignment, course, student or grader. It states no retention period. Blackboard offers a downloadable grade-history log.
- **Target.** BP-AUDIT-INTEGRITY-001, BP-AUDIT-ATOMICITY-001, BP-AUDIT-SEARCH-001, BP-AUDIT-WRITE-001, BP-GRADE-CORRECT/WITHDRAW-AC-001, LB-08 (J-C13), BP-AUDIT-EXPORT-001 (list C, disabled).
- **Recommendation.**
  - Append-only grade version rows hold the exact values, label, policy_version_id, reason for correct and withdraw, actor and capability. The BP-AUDIT-WRITE-001 fact is written in the same transaction and references the version and request/intent/effect ids. Do not create a second event table that copies learner data.
  - Revoke UPDATE and DELETE on both. Add RLS plus explicit tenant and leaf predicates on every backend query.
  - Expose history through BP-AUDIT-SEARCH-001 filters (learner or subject, assessment, actor, time window), plus a history view inside the BP-GRADE-* reads for authorized staff. Do not create four separate operations.
  - Retention and legal hold belong to LB-08 counsel, not engineering.
  - Log withdraw as an event. No export.
- **Estimated time saved.** Retrofitting audit onto mutable rows later cannot recover overwritten history. None counted.
- **Sources.** https://canvas.instructure.com/doc/api/grade_change_log.html ; https://help.anthology.com/blackboard/instructor/en/grading/work-offline-with-grade-data/download-grade-history.html.

### 3.8 Corrections as new versions, appeals as separate linked records
- **What they do.** Canvas grading periods close by date. Blackboard override grades beat later attempts. Neither vendor models a student appeal.
- **Target.** LB-07, BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001, BP-GRADE-APPEAL-001 and -AC-001, OWNER-ACADEMIC-001.
- **Recommendation.**
  - A correction is always a new version through the configured approval path, never an in-place change.
  - Reject any "override" event. It has no atomic row in the profile, and Blackboard's override-beats-later-evidence behaviour is the thing to avoid.
  - The correction window, higher authority and permitted reasons exist only if the school's written policy states them. Use school-local dates and map any "higher authority" to an existing operation and one of the five roles. With nothing stated, every correction needs a reason plus approval.
  - Add to LB-07: "how and until when may a published grade be corrected, and by whom?"
  - Enable BP-GRADE-APPEAL-001 only if the school has an appeal stage. Model it as its own staff-recorded record: filing deadline, who recorded it, reference to written evidence held on paper, a decider different from the original author and approver, outcome, whether notice was given, and an optional link to the resulting correction version. Do not collect guardian identity or attachments. Appeal existence never changes a grade.
- **Estimated time saved.** Reuses the 3.6 and 3.7 machinery. None counted.
- **Sources.** https://canvas.instructure.com/doc/api/grading_periods.html ; https://help.blackboard.com/Learn/Instructor/Original/Grade/Grading_Tasks/Override_Grades.

---

## 4. Files and submissions

Files are off in release 1. OWNER-FILE-001 was decided "no uploads, downloads, attachments or exports", every BP-FILE-* row is disabled, and D3-FILE-FORMATS approves no format, size or scanner constant. The lessons below are hardening acceptance criteria for the dormant D3-FILE lane and design input for a later profile. Do not count them toward R0.

### 4.1 Reserve, transfer, confirm, with the file hidden until confirmed
- **What they do.** Canvas takes the file's name, size and type first, creates a pending record, and returns an upload location with signed expiring parameters. The client sends bytes without its API token and then confirms. The file stays hidden until confirmation. Blackboard uploads first and then references the upload id.
- **Target.** D3-FILE, BP-FILE-001, BP-FILE-CONFIRM-AC-001, BP-FILE-CAPABILITY-CUSTODY-001, BP-BLUEPRINT-0402, ADR-007 section 8.
- **Recommendation.** Keep the reserve, transfer, confirm, separate scan, USABLE, separate attach, read chain exactly as BP-FILE-001 defines it. Make these tested:
  - Reserve records the caller, purpose, declared size and type as an expected byte contract.
  - Confirm verifies the reservation, object identity, stored byte count, size and detected type, and records the digest and provider version.
  - A mismatch or expired reservation is a refusal. The object goes to REJECTED/CLEANUP_PENDING and never becomes QUARANTINED.
  - Add immutable promotion of the verified version before scan or attach, or prove provider write-once. Canvas has no such step.
  - An unconfirmed reservation is invisible to every read and attach path.
  - The client checkpoint stores only opaque reservation and file ids, never a provider path or capability URL.
  - Expiry and sweep values come from the profile, not from Canvas's roughly 30 minutes.
  - If bytes travel by signed URL in a later profile, the AC-008 suite, the G-23 eTag check and a named scanner policy become mandatory first.
- **Estimated time saved.** None counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/file.file_uploads.

### 4.2 A submission points at file ids, and submission types are an allowlist
- **What they do.** A Canvas assignment declares which submission types it accepts. File submissions pass ids from the upload flow, and URL submissions are a separate type.
- **Target.** BP-LMS-001 (deferred), BP-BLUEPRINT-0399-AC-001 (control prerequisite), BP-FILE-ATTACH-001, D3-FILE.
- **Recommendation.**
  - For a future LMS profile, make submission a closed enum: TEXT, LINK, FILE.
  - FILE accepts only an opaque BrightPath file id, so a URL in a file field is rejected. Attach is the canonical BP-FILE-ATTACH-001, which requires USABLE status, same tenant and leaf, the right purpose and the submitting learner.
  - LINK is a visibly external hyperlink with no scan state. The server never fetches or unfurls it.
  - An extension and type check at attach is an extra consistency check, not the safety gate.
  - Do now, regardless of LMS timing: remove or deny the assignment multipart direct-insert and public-URL path to satisfy BP-BLUEPRINT-0399-AC-001, with a direct-call test.
- **Estimated time saved.** Settles the DTO shape and gives a ready test list. None counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/resources/submissions ; https://developerdocs.instructure.com/services/canvas/resources/assignments.

### 4.3 Numbered, immutable attempts
- **What they do.** A Canvas submission has an incrementing attempt number, a cap and per-student extra attempts, and a "grade matches current submission" flag. Instructors cannot delete a submission, and the remedy is to allow resubmission.
- **Target.** BP-LMS-001 (later profile), BP-GLOBAL-AC-004, BP-BLUEPRINT-0562-AC-001, BP-FILE-CLEANUP-AC-001, LB-07.
- **Recommendation.**
  - An immutable attempt row is keyed by tenant, leaf, assignment, student and attempt_no, with a unique constraint. The server assigns attempt_no, and creation carries an intent_id and bound idempotency key, so a lost-response retry cannot create attempt 2.
  - File references are stored against the attempt, and a replacement is a new attempt.
  - Late, missing and excused are computed projections against the school's due and lock dates in school-local time.
  - Extra attempts and redo requests are separately catalogued operations.
  - The "grade matches" flag is derived. Visibility is governed by grade review and publication states.
  - A file referenced by an attempt counts as an active reference, so BP-FILE-CLEANUP-001 refuses to purge it, and a hold also blocks it.
- **Estimated time saved.** None counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/resources/submissions.

### 4.4 Per-purpose limits and quotas
- **What they do.** Canvas has course, user and group quotas, and submission files are not counted against the student's personal quota. Blackboard has a global size limit plus per-extension-group limits. Quota rules confuse users when they are not explained.
- **Target.** OWNER-FILE-001, D3-FILE-FORMATS, BP-FILE-RESERVE-AC-001, ADR-007 profile values, OWNER-UX-001.
- **Recommendation.**
  - Record the limits as a signed profile value, not a constant, and do not create it for V1. When a file-enabled profile is proposed, add a table of purpose, allowed types, maximum bytes and maximum files per attempt, which may only narrow the unactivated ceiling lists.
  - Account bytes per purpose, scoped by tenant and leaf. Whether submission bytes also count toward a tenant or school total is an open decision to settle with a user-visible explanation.
  - Make the reserve-time budget check atomic.
  - Size caps from measurement on the named low-end device and the constrained-network profile.
  - Use the error text "allowed X, you sent Y".
  - Add no purposes the profile does not need. In particular, no ROSTER_CSV and no CHAT_IMAGE.
- **Estimated time saved.** None counted.
- **Sources.** https://community.canvaslms.com/t5/Canvas-Resource-Documents/Canvas-File-Quotas/ta-p/387061 ; https://help.anthology.com/blackboard/administrator/en/system-management/file-size-upload-limit.html.

### 4.5 Keep uploaded bytes off the session origin, with previews as a separate derivative
- **What they do.** Blackboard has an alternate-domain control so uploaded files open from a different domain without the main session. Canvas converts documents for preview asynchronously, with size and page limits and a download fallback.
- **Target.** BP-FILE-001, ADR-005, ADR-007 section 8, BP-FILE-REVOCATION-BOUNDARY-001, CLAUDE.md rule 6.
- **Recommendation.** This applies to a later file-enabled profile only.
  - Direct capability mode: the object lives on the provider's origin, with the stored content type set server-side from the detected type and attachment disposition requested. Keep provider evidence that the headers behave as claimed.
  - Proxy mode: the response is on the session origin, so it must send Content-Disposition attachment, `X-Content-Type-Options: nosniff` and a restrictive CSP for everything outside a small inline allowlist.
  - Never serve HTML or SVG inline in either mode. Inline PDF is an explicit profile choice.
  - Check the portal CSP `img-src`, `frame-src` and `connect-src` when the first file screen is built.
  - Do not build a conversion service. Use "preview unavailable, download instead". Any later preview is a separate derived object that never gates the original's USABLE state.
  - Add "never cache signed URLs" to the later PWA profile. V1 has PWA mode off.
  - The finding that neither vendor documents malware scanning supports keeping BrightPath's stricter quarantine gate.
- **Estimated time saved.** Avoids a conversion pipeline. None counted.
- **Sources.** https://help.anthology.com/blackboard/administrator/en/security/system-and-information-integrity.html ; https://developerdocs.instructure.com/services/canvas/resources/files.

### 4.6 No bearer-style file links, so re-authorize on every read
- **What they do.** Canvas file links historically carried a verifier code that let any holder bypass the file's permissions. Canvas has deprecated it in favour of per-user expiring links.
- **Target.** D3-FILE (staff exemption, generic GET bypass), BP-FILE-001, BP-FILE-REVOCATION-BOUNDARY-AC-001, ADR-006, ADR-007 section 8.
- **Recommendation.**
  - Persist only the opaque file id.
  - At each read, resolve the file and check the caller's current relationship against the specific referencing resource, with tenant and leaf predicates. Then issue the capability or proxy the bytes, per the profile's mode for that data class.
  - Remove the staff-role exemption in `files.service` and the generic GET path that bypasses conversation membership.
  - Log denials with opaque ids only.
  - Be exact about revocation. A provider-signed URL is a bearer token until expiry. After revocation, issuance and renewal fail, an already-issued direct URL works until expiry, and the proxy stops at its next boundary. Delivered bytes are never recalled.
  - Copy, audit and incident procedures must state the non-recall boundary. The profile declares the exposure bound, so do not hard-code "minutes".
- **Estimated time saved.** Gives a concrete anti-pattern for review. None counted.
- **Sources.** https://developerdocs.instructure.com/services/canvas/resources/files ; https://support.cidilabs.com/knowledgebase/addressing-verifier-parameters-in-course-content.

---

## 5. Operations, release, privacy, accessibility, incidents

### 5.1 Feature-flag lessons: keep the principle, drop the machinery
- **What they do.** Canvas flags have off, allowed and on states with parent locks, so no lower level can undo a higher decision. Blackboard ships bigger changes disabled and lets administrators enable them later.
- **Target.** ADR-007 sections 3, 5, 6 and 7, FIRST_SCHOOL_PORTAL_V1 sections 3 and 4, BP-RELEASE-AC-001, BP-TRUTH-AC-001, LB-09, LB-12.
- **Recommendation.**
  - Adopt only the principle that a lower level cannot undo a higher decision. The signed manifest already provides it.
  - Do not adopt Canvas's inherit/allowed overlay or a writable flag API. ADR-007 manifests are complete profiles, never deltas.
  - The portal gets the enabled operations for the one selected manifest through LB-12 profile-driven discovery, and nothing about disabled ones. It is presentation only.
  - A deep link to a disabled screen shows a generic "not available in your school's release" page with no row names.
  - Per-row reasons and release-note links live in the operator/owner view.
  - List B stays disabled by default. There is no tenant-admin enablement in V1.
- **Estimated time saved.** None counted.
- **Sources.** https://canvas.instructure.com/doc/api/feature_flags.html ; ADR-007.

### 5.2 Release notes with dates per manifest revision
- **What they do.** Canvas runs beta, test and production tiers, and each deploy note lists the feature, its default state and its availability dates. It renamed the beta tier because the old word set the wrong expectation. Blackboard publishes test and production dates per release.
- **Target.** OWNER-OPS-001, OPS-STAGING-001, J-C17, J-U03, ADR-007 section 10, LB-30, LB-35.
- **Recommendation.**
  - Write one short, internal release note per manifest revision, sent to the school contact. Fields: what changed (operation ids added or removed), state at issue (DISABLED or STAGED), admission receipt date, planned transition date. Take dates from the J-C17 calendar and label them as plans.
  - Rollout order: tests on the two-tenant, two-sibling-leaf seed, then hosted staging on synthetic data, then the same artifact digest to production, then the cohort manifest DISABLED to STAGED after the 24-hour dwell.
  - The first-school manifest never leaves STAGED. Do not add an ENABLED step and do not create a beta channel for the school.
  - Keep "staging environment" and "STAGED manifest state" as distinct words.
  - Synthetic-data-only staging is already decided in OPS-STAGING-001.
- **Estimated time saved.** About half a day for the template (guess).
- **Sources.** https://community.canvaslms.com/t5/Canvas-Deploys/Canvas-Deploy-Notes-2020-09-23/ta-p/405192.

### 5.3 Calendar layering
- **What they do.** A Canvas term sets default dates, a course may override and a section may override that. After the end, access is read-only.
- **Target.** BP-ACADEMIC-CALENDAR-001, BP-ACADEMIC-COHORT-001, BP-ATTENDANCE-POLICY-001, BP-ATTENDANCE-SESSION-001, BP-GLOBAL-AC-006, LB-07.
- **Recommendation.**
  - Use the precedence the profile rows already imply: school year, then term, then cohort-per-period. One default plus narrow overrides.
  - Treat a calendar change as versioned supersession with prior versions retained.
  - Add no section tier, per-role override, external calendar id or per-term time zone. There is one authoritative school time zone.
  - Use term dates to bound which sessions can open. Enforce a correction window only if the school's signed attendance policy sets one, effective-dated and server-evaluated. Leave it unset by default.
  - Corrections are append-only with a reason at all times, not only after term end.
- **Estimated time saved.** None counted.
- **Sources.** https://canvas.instructure.com/doc/api/enrollment_terms.html.

### 5.4 Export and exit as a bounded, versioned, tenant-scoped job (post-release-1)
- **What they do.** Canvas Data 2 offers one snapshot plus incremental changes, with every record tagged by root account and output deleted after 24 hours. Blackboard separates a content-only export from a full archive with learner data.
- **Target.** OWNER-EXPORT-001, LB-06-F12, LB-06-F09, BP-EXPORT-GENERATE-001, BP-EXPORT-RETRIEVE-001, BP-FIN-EXPORT-001, BP-TENANT-DELETE-001, BP-TENANT-RESTRICT-001, LB-08, J-C09.
- **Recommendation.** This is design input for the F12 increment, not release 1.
  - Keep the F12 shape: a school-administrator-run return and an operator-run deletion. The operator never reads content.
  - Produce one snapshot per purpose, content-addressed, with a manifest (schema version, table list, row counts, checksums) and CSV formula-injection encoding. Prefer bounded inline responses. If a link is unavoidable, do the AC-008 work first.
  - Make "structure" and "records" separate catalogue operations, with "records" gated by LB-08 and school-administrator approval.
  - Derive scope from the server principal. Write an audit fact and apply a rate limit per export. Show an explicit irreversibility warning.
  - Defer incremental and analytics APIs until after the pilot.
  - Until the increment exists, the fallback is retain-and-restrict, and the agreement promises outcomes, not features.
- **Estimated time saved.** None counted.
- **Sources.** https://developerdocs.instructure.com/services/dap/query-api/query-api-reference ; https://help.blackboard.com/node/40336 (search summary).

### 5.5 Recovery and retention stated in plain, evidenced numbers
- **What they do.** Blackboard keeps daily course archives for at least 30 days and tells customers what it can recover. It shortened deleted-file retention when long retention strained backups. Canvas can undelete many item types but not all.
- **Target.** OWNER-OPS-001-TARGETS, OPS-BACKUP-001, OPS-BACKUP-002, LB-32, LB-06-F20, LB-08-RIGHTS-INCIDENT, OWNER-COMMERCIAL-001.
- **Recommendation.**
  - Do not state any RPO or RTO to the school until the evidence conditions in OWNER-OPS-001-TARGETS are met (7 green nights, one real-artifact restore, a backup heartbeat at most 26 hours old, a restore receipt at most 35 days old). Then state them as targets, not guarantees. No uptime guarantee is given.
  - Use the decided profile sentence: acknowledged commits are durable in the primary database. After database loss, the recovery point is the latest verified daily backup (target 24 hours), and records entered since then come from the school's paper registers and receipt books.
  - Backup facts come from OPS-BACKUP-002: encrypted artifacts kept 14 days, a weekly off-GitHub copy and a monthly restore rehearsal. Do not promise Blackboard's 30 days. Counsel reconciles deletion periods with backup age-out.
  - Treat the restore rehearsal receipt as the evidence for any recovery claim.
  - State plainly what has no undelete: anything since the last backup. Build no self-service restore in V1.
- **Estimated time saved.** Avoids a retention promise the backup job cannot meet. About 1 day for the statement (guess).
- **Sources.** https://help.blackboard.com/node/44827 (search summary) ; https://teamdynamix.umich.edu/TDClient/30/Portal/KB/Article/309/Restore-or-Undelete-Items-Announcements-Assignments-Quizzes-etc-in-Canvas-Courses.

### 5.6 A dated, scoped Accessibility Conformance Report
- **What they do.** Canvas and Blackboard publish VPAT-style reports that name the audited build, audit date, method and sample, and exclude anything changed afterward. Add-ons have their own reports.
- **Target.** LB-24, OWNER-UX-001, BP-GLOBAL-AC-008, LB-27, BP-TRUTH-AC-001, LB-08.
- **Recommendation.**
  - Test every enabled screen against WCAG 2.2 AA, with keyboard-only and screen-reader passes on the decided matrix (current Chrome/Edge on Windows 10/11, and the named low-end Android phone with Chrome). The sample-based report format is only for the buyer-facing summary.
  - Record the exact screen-reader pairings in the LB-24 state specs, since the decisions do not name them.
  - Produce a short VPAT 2.5-style report naming the artifact-set digest (not a git commit), audit date, method, sample and per-criterion status.
  - Claim only the audited screens and journeys. Say that changes after the audit date are not covered. Re-run it when enabled screens change.
  - Share it with the school under the agreement. A public listing waits for LB-27 and counsel.
  - Printed reports do not apply in V1, since there are no exports.
- **Estimated time saved.** Borrowed structure and wording. About 1-2 days (guess).
- **Sources.** https://canvaslms.com/accessibility ; https://help.anthology.com/ally-lms/en/getting-started/accessibility-overview.html.

### 5.7 Incident communication: two classes, defined containment, no early "resolved"
- **What they do.** Canvas's 2022 post-incident write-up named process changes. One analyst's account of a 2026 incident is that the status page said "resolved" while exposure continued, with no named executive owner. That account is a single secondary source.
- **Target.** OWNER-OPS-001-ONCALL, LB-33, BP-INCIDENT-MANAGE-001, BP-TENANT-RESTRICT-001, LB-08-RIGHTS-INCIDENT, LB-08-PUBLIC-TEXT, J-C13, J-C15.
- **Recommendation.**
  - Use two classes. For availability SEV1, acknowledge within 15 minutes and tell the school within 30. For security or data incidents, call and email the school's named incident contact first, from the named owner. Time limits and legal wording come from counsel's matrix and stay blank until then.
  - Define "contained" by abort criteria X1-X10 and BP-TENANT-RESTRICT-001. An incident is not "resolved" until containment is verified and the post-incident write-up, listing process changes, is sent.
  - Write only the operational parts of the message templates (facts, actions, next update time). Leave legal text to counsel.
  - Fold a "status says fine but data was exposed" case into the already-decided breach tabletop (staging, by 2026-12-04).
  - Decide separately whether a status page is needed. None is specified today.
  - Do not cite the 2026 event in any BrightPath document until Instructure's own page has been read.
- **Estimated time saved.** About 1 day for operational templates (guess).
- **Sources.** https://onedtech.philhillaa.com/p/instructure-is-risking-the-trust-that-built-canvas (single secondary source).

### 5.8 Tenant isolation for every read path
- **What they do.** Canvas Data 2 scopes each record to a root account and a caller to their own. The reported 2026 entry point was a free-tier account class that widened the attack surface.
- **Target.** CLAUDE.md rule 8, ADR-006, SCHOOL-SCOPE-AC-003 and AC-008, BP-AUTHORITY-AC-002, RELEASE-AUTH-AC-004, J-C17, J-C13, BP-SAAS-TRIAL-001 (list C, disabled).
- **Recommendation.**
  - Treat this as confirmation of rule 8, not new design. A tenant tag alone is too coarse. Every read needs tenant, leaf and resource predicates, because Prisma bypasses RLS.
  - Record "no free tier, trial or open sign-up" as a security control.
  - For every export, report and audit-search path, derive scope from the server principal, with a test that a caller-supplied scope is rejected.
  - Add an isolation case per new read path on the J-C17 seed: tenant B, sibling leaf B1 and out-of-cohort tenant X see nothing of tenant A.
  - Log authorization denials with opaque ids and no PII or payloads.
  - Name who tells the school the real scale after an incident: the named owner.
- **Estimated time saved.** About half a day to add the test pattern (guess).
- **Sources.** https://developerdocs.instructure.com/services/dap/query-api/query-api-reference.

---

## Top 10 to apply first for the first-school release

Ordered by effect on the release-1 blockers (LB-07, LB-09 freeze on 2026-10-24, LB-20, LB-21) and by cost of getting it wrong later.

1. **Shared ceiling service with a generic accept refusal and step-up** (1.2). It is needed by LB-20, and before the OpenAPI freeze it avoids a later contract change.
2. **Transition-level separation of duties, with an empty grant-time matrix until LB-07 fills it** (1.4). Finance and grade integrity depend on it, and it is already decided.
3. **Closed, immutable roles, append-only grants and a durable authority-generation check** (1.3). It also removes the `platform_admin` content-authorization drift that LB-21 must prove.
4. **Separate invitation and grant records, with the grant created only in the accept or issue transaction** (1.6). It gives LB-20 testable states.
5. **Roster batch: reconcile by key, never delete, per-row outcomes, item-atomic restartable batch record, scoped learner-number key** (2.1-2.5). Put the validation operation into the catalogue before 2026-10-24 and settle the update/no-update question with the J-C25 reviewer.
6. **Policy version containing scale, rounding, weights and unmarked-work treatment, with the new LB-07 questions added** (3.1-3.4). The written policy is due 2026-11-06, so ask now.
7. **One publish event, a server-side grade state machine, append-only grade versions and audit-linked history** (3.5-3.8). It replaces the mutable `grades` row and the boolean `is_published`.
8. **Isolation proof: two-sibling-leaf matrix, operator denied all school content, scope never taken from the request** (1.5, 5.8). This is LB-21 evidence.
9. **Close the legacy file paths even though files are off** (4.2, 4.6). Deny the assignment multipart/public-URL path (BP-BLUEPRINT-0399-AC-001) and remove the staff-role exemption and conversation-membership bypass on file reads.
10. **Evidence pack for operations: recovery statement tied to restore receipts, two-class incident runbook, per-revision release note, WCAG 2.2 AA report on the audited artifact** (5.5, 5.7, 5.2, 5.6). No RPO or RTO claim is made before the evidence exists.

---

## Pitfalls

- **Silent no-ops.** Canvas silently ignores a value when an ancestor locked the permission. BrightPath returns a stable error to authenticated issuers instead, but one generic refusal to unauthenticated invitees.
- **Role retirement is not revocation.** In Canvas, deactivating a role leaves existing holders with access. Revoke at the grant, and prove the revocation across two instances.
- **Additive unions.** Role exclusions do not hold in Blackboard. Enforce separation of duties at the transition.
- **Hidden retroactivity.** Late-policy edits, scale edits and institution-default changes surprise users. In BrightPath a policy change never recomputes published grades. Supersede it with a new version.
- **Implicit rounding.** Both vendors leave rounding implicit, and teachers shift boundaries to emulate it. Store the rounding rule and both values.
- **Overlapping visibility controls.** Canvas's post policy plus hide confuses instructors. Use one publish event.
- **Diff baselines and sticky fields.** Canvas's diff is blind to edits made outside the import, and sticky fields cause "nothing happened" cases. Reconcile against current state instead.
- **Complete Refresh.** A short corrective file can disable a whole roster. BrightPath has no delete-by-omission mode.
- **Bearer file links.** Canvas verifier links bypassed permissions. A direct signed URL still cannot be recalled before expiry, so state that honestly.
- **Status-page-only incident handling.** Do not rely on a status page for a data-exposure event.
- **Source quality.** Several claims rest on search summaries or university pages, not primary vendor pages, and some pages redirected or returned 404. This applies to Blackboard hierarchy inheritance and Login As, Blackboard 30-day archives and the 99.9% SLA, Blackboard system and institution role id immutability, the Canvas role-permissions PDF, the Canvas 30-minute permission lag, Blackboard "no unpost", the Canvas pairing-code details, and the 2026 Canvas incident. Re-verify these before they reach an ADR or the customer agreement.
- **Estimates.** The time-saved figures are guesses and were not independently sourced.
- **Decision status.** The owner decisions these lessons lean on are not owner-approved until receipts are signed.

---

## Rejected lessons

- **Field stickiness and a destructive-share ceiling (enrolment).** No enabled row edits learner fields after onboarding, and the batch never withdraws, so there is nothing to protect.
- **Cross-listing and sections (enrolment).** The profile is one day school with one class per learner per period, and a combined-class model would breach the leaf scope.
- **Writable feature-flag API, inherit/allowed states and "locked by release profile" rows (5.1).** These conflict with the complete-manifest model and with absent-not-flagged disabled rows.
- **Canvas-style applies-to-descendants and a speculative "never tenant-wide" list (1.1, 1.5).** ADR-006 forbids cascades, and release 1 has no tenant-wide role.
- **Grade-point fields, "override" grade events, drop-rule columns and multi-marker UI (grading).** They are out of the first-school profile or have no atomic row.
- **A default grading scale template (3.1).** OWNER-ACADEMIC-001 says no scale is ever invented.
- **Conversion or preview pipeline, ROSTER_CSV and CHAT_IMAGE purposes, student-generated guardian pairing codes (files, authz).** They are not needed by the profile or do not fit pre-primary and primary learners.
- **Self-service restore, a published 99.x% SLA and Blackboard's 30-day backup retention (5.5).** They contradict the OPS-BACKUP-002 and OWNER-COMMERCIAL-001 decisions.
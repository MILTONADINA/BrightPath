# Tertiary attendance aggregate

Status: DRAFT

Decision reference: feature 85 O-85-1, reaffirmed by the supervising session
for the owner on 2026-12-22 at 00:38 CST. This note records that boundary;
it is not a release admission or an accepted numbered ADR.

Course attendance has its own aggregate (`course_sessions` / `course_attendance`),
separate from school attendance (`attendance_records` / `attendance_entries`).
Historical class-day registers stay in their existing tables and are not
converted to course sessions. Registration and academic-period authority remain
in their owning domains; attendance must bind their exact scoped versions.

Every aggregate, child, signal, correction and projection carries `tenant_id`
and the non-null ADR-006 school-leaf `organization_id`. Physical relationships
preserve both keys, together with the resource identity. Backend predicates
include both keys because Prisma bypasses RLS; RLS independently denies
non-bypass access outside the same scope. No null school acts as a wildcard.

Records are sealed on authoritative commit. An unmarked learner stays unmarked
until a deliberate decision; capture signals are separate evidence, never marks.
A sealed record is never overwritten: correction appends a superseding version
with a non-empty reason, actor, authoritative receipt instant and prior-version
reference. Compare-and-set rejects stale versions. The protected mutation and
its audit entry commit in the same transaction; failed audit persistence rolls
back the mutation. Replays preserve the original identity and changed payloads
under the same operation identity conflict.

What is shared with school attendance: tenant/school scope, explicit unmarked
state, sealed-record and complete-register patterns, version conflict handling,
mandatory-reason append-only correction and atomic audit patterns.
What is not shared: tables, class-day identities or stored percentage authority.
The course-session model must not destabilise the school-day register.

No operation is admitted by this decision. FIRST_SCHOOL_PORTAL_V1 continues to
refuse tertiary attendance, and QR, NFC, biometric, warning, eligibility and
guardian effects stay independently unapproved. Catalogue entries, grants and
release receipts remain with their owners.

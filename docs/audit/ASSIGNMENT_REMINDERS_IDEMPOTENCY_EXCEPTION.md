# Recorded exception: assignment effectful writes without durable idempotency

Status: OPEN, owner decision required. NOT approved: no owner has accepted this
exception, and it is not registered as `UNENFORCED` spec debt because the
specification ratchet (`scripts/check-spec-traceability.mjs`) refuses new
`UNENFORCED` members; it stays a visible open item referenced from
`INV-TRUTH-030` (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`) and
`backend/src/assignments/assignment-reminders-create.helper.ts`.
Recorded 2026-10-20 on branch `fix/audit-assignments-20261019` (round-3 review
finding 6, extended by round-4 review finding 6).

## What is not done

`POST /assignments/:id/reminders` (`backend/src/assignments/assignment-reminders-create.helper.ts`)
inserts one `assignment_reminders` row per submitted rule. It has no idempotency
key and `assignment_reminders` has no natural-key unique index. A client retry
after a lost response therefore inserts duplicate rules, and each duplicate
counts toward the 100-rule per-assignment cap (409 once exceeded).

## Same gap: file uploads

`POST /assignments/:assignmentId/files` and `POST /assignments/submissions/:submissionId/files`
(`backend/src/assignments/assignment-file-uploads.service.ts`) write the object
bytes to Storage and then insert the `assignment_files` / submission-file row.
They carry no idempotency key and have no natural-key unique index, so a retry
after a lost response stores the bytes and the row again. They are effectful in
the same sense as the reminder POST and fall under the same owner decision.

## What is in place

- The assignment-file POST inserts under the same tenant-predicated lock on the
  parent `lms_assignments` row that the assignment delete holds
  (`backend/src/assignments/assignment-file-create.helper.ts`), so an upload
  racing a delete either is purged by it or fails 404 and removes its object.
  This closes the orphan, not the retry duplicate.
- The cap is arbitrated by the database: the tenant-predicated parent
  `lms_assignments` row is locked `FOR UPDATE` in the same transaction that
  counts and inserts (INV-CONC-030), so concurrent POSTs cannot overrun 100.
- Duplicates are visible and removable: `GET :id/reminders` lists them and
  `DELETE /assignments/reminders/:reminderId` soft-deletes one, freeing a slot.

## Why it is not fixed here

A durable fix needs a migration (an idempotency-key column or a unique index on
the rule's natural key, `supabase/migrations/`) and a product decision on the
contract: caller-supplied `Idempotency-Key` header versus a natural-key rule such
as `(tenant_id, assignment_id, reminder_type, days_offset)` where a repeated
rule is a conflict or a no-op. Both change the public API and the schema, so the
choice belongs to the owner (backend/AGENTS.md: applicable effectful mutations
implement their declared durable idempotency contract; this route's contract is
not yet declared).

## Decision needed

1. Pick the idempotency contract (key header or natural key), for the reminder
   POST and for the two upload POSTs.
2. Ship the migration and the Prisma schema change, then add a replay test
   against a real Postgres.

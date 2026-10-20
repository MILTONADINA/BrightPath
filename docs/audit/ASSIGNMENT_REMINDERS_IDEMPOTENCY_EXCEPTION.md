# Recorded exception: POST /assignments/:id/reminders has no durable idempotency

Status: OPEN, owner decision required. Recorded 2026-10-20 on branch
`fix/audit-assignments-20261019` (round-3 review finding 6).

## What is not done

`POST /assignments/:id/reminders` (`backend/src/assignments/assignment-reminders-create.helper.ts`)
inserts one `assignment_reminders` row per submitted rule. It has no idempotency
key and `assignment_reminders` has no natural-key unique index. A client retry
after a lost response therefore inserts duplicate rules, and each duplicate
counts toward the 100-rule per-assignment cap (409 once exceeded).

## What is in place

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

1. Pick the idempotency contract (key header or natural key).
2. Ship the migration and the Prisma schema change, then add a replay test
   against a real Postgres.

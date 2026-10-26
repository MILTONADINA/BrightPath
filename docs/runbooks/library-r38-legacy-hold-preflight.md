# Library r38: legacy-hold preflight

Applies before `supabase/migrations/20261023120000_library_review_r38_hardening.sql`
is applied to any database that holds legacy `library_reservations` rows. The
library migrations have not been applied to a hosted database so far; this is
the procedure for the first one that has legacy data.

## Why the migration can stop

Section 2 of the migration backfills each legacy-shape hold (`target_kind IS NULL`)
with the school of its book (`library_books.organization_id`, matched on the
hold's own `book_id` AND `tenant_id`). It then raises `23514` and rolls back if
any legacy hold is still left without a school. The foreign key
`library_reservations_book_id_fkey` makes a missing book impossible, so such a
hold names a book that belongs to a DIFFERENT tenant than the hold. A hold like
that has no school to inherit, and the migration will not invent one.

## 1. Detect (read-only, run before applying)

```sql
SELECT r.id, r.tenant_id, r.book_id, r.student_id, r.staff_id, r.status,
       b.tenant_id AS book_tenant_id
FROM public.library_reservations r
LEFT JOIN public.library_books b
  ON b.id = r.book_id AND b.tenant_id = r.tenant_id
WHERE r.target_kind IS NULL
  AND r.organization_id IS NULL
  AND b.organization_id IS NULL;
```

Zero rows: apply the migration. Any row: resolve every one first.

## 2. Resolve (owner decision, per row)

A cross-tenant hold is corrupt data, not a hold any school can honour. The owner
of the tenant decides between:

- Cancel it. Keep the evidence in the quarantine table first, then close it:

  ```sql
  INSERT INTO public.library_backfill_quarantine
    (tenant_id, organization_id, source_table, source_id, reason)
  SELECT r.tenant_id, NULL, 'library_reservations', r.id,
         'legacy_hold_book_outside_tenant'
  FROM public.library_reservations r
  WHERE r.id = ANY ($1::uuid[])
  ON CONFLICT (source_table, source_id) DO NOTHING;

  UPDATE public.library_reservations
  SET status = 'cancelled', updated_at = now()
  WHERE id = ANY ($1::uuid[]);
  ```

  A cancelled legacy hold still has no school, so it is still matched by the
  detection query. Cancelling alone does not unblock the migration; use the next
  option for the rows that must stay on record.

- Re-point it at a book of its own tenant (`UPDATE ... SET book_id = <book of the
  same tenant>`), after which the migration backfills the school itself.

- Delete it, only after the quarantine insert above and the owner's written
  approval. The row is unrecoverable afterwards.

Re-run the detection query until it returns zero rows, then apply the migration.

## Rollback

Nothing here changes schema. The quarantine insert is removed with
`DELETE FROM public.library_backfill_quarantine WHERE reason = 'legacy_hold_book_outside_tenant';`.

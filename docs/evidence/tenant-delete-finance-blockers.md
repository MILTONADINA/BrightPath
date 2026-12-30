# What still stops a tenant's rows being removed (FR-019, listed, not changed)

The product does not hard-delete a tenant
(`backend/src/platform/platform-tenant-decommission.helper.ts:4-32`), and this
job adds no route or service that does. The list is for a future deletion plan.

Source: the whole committed chain plus `20261223042000`, replayed into
in-process PostgreSQL (PGlite) and read from its catalog. The rows are in
`tenant-delete-finance-blockers.tsv` with file and line. `line_match` says how
the line was found: `name` (the constraint or trigger is named on it), `column`
(the referencing column in the table's DDL) or `table` (only the table's DDL).

1,170 tables cascade from `public.tenants`.

## Proven blockers inside the trigger's fifteen tables

A tenant holding one of these rows is refused with `23503`, with or without this
migration. Both keys lack `ON DELETE CASCADE`.

| Constraint | Added at |
|---|---|
| `payment_allocations_tenant_id_fkey` | `supabase/migrations/20260321000002_add_tenant_id_to_fk_tables.sql:22` |
| `credit_note_applications_tenant_id_fkey` | `supabase/migrations/20260321000002_add_tenant_id_to_fk_tables.sql:16` |

## The whole list

| `kind` in the TSV | Entries | Result of the probe |
|---|---|---|
| `tenant-key`: a key to `tenants` that does not cascade | 110 | 45 refused the removal, each naming its own key. 65 not probed. |
| `delete-trigger`: a row DELETE trigger on a cascaded table whose function has a `RAISE` | 356 | 91 refused the delete, all deliberate guards (append-only, immutable). 7 allowed it for the probe row. 258 not probed. |
| `inner-key`: a non-cascading key between cascaded tables | 122 | Not probed. Read from cascade depth: 111 `blocks-by-order`, 11 `order-dependent`. |

Limits, so that nobody reads more into the list than it shows:

- A probe is one placeholder row, written with `session_replication_role =
  replica`, then deleted with enforcement on. `not-probed` means the placeholder
  failed a CHECK or generated column, so nothing is known about that entry.
- A trigger that allowed the probe row may still refuse other rows (a state
  guard).
- `inner-key` is an inference. PostgreSQL runs cascades breadth first, so the
  check for a removed row runs before tables deeper in the cascade are emptied.
- Keys that cascade, and keys to tables outside the cascade, are not listed.
- A trigger that refuses by calling another function that raises, with no
  `RAISE` of its own, is not listed. UPDATE triggers reached by `SET NULL` are
  not listed: in the tenant removal measured here, no UPDATE fired on any of
  the fifteen tables.

## Same shape as the defect fixed here

A DELETE trigger that writes a row for the tenant being removed.

- `bp_native_session_custody_on_delete`
  (`supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql:216`)
  inserts a `native_session_custody_events` row with the session's tenant. It
  is masked today: `user_sessions_tenant_id_fkey` refuses first. In a throwaway
  database with that key made cascading (and the revocation's tenant key
  dropped), the removal then failed with
  `native_session_custody_events_tenant_id_fkey`. Anyone who makes the session
  keys cascade must change this function in the same migration.
- `bff_end_support_on_session_change`
  (`supabase/migrations/20261208091534_bind_support_elevation_to_bff.sql:64`)
  can insert an `audit_logs` row. With one open web support session, the removal
  succeeded on the replayed chain. I infer this relies on `impersonation_logs`
  being emptied before `bff_sessions` (cascade order between the two); that
  order was not tested the other way round.
- `bump_finance_materialization_generation` is the only DELETE trigger on a
  cascaded table with an `INSERT` in its own body.

No `ON DELETE SET NULL` key into a cascaded table sets a `NOT NULL` column.

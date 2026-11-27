# Gate [8] — custom Semgrep invariants ratchet (2026-11-26)

## Reproduction

Semgrep with `.claude/semgrep/brightpath-invariants.yml` over the HEAD
(aaaea6e353) versions of the four files reports exactly the four new
fingerprints of the 059e361cdb run:

- `brightpath-no-float-money` AllocationForm.fr-022.test.tsx:33 `invoice_number: number,`
- `brightpath-no-float-money` system-email-issuance.store.spec.ts:86 `{ charged: number }`
- `brightpath-no-float-money` system-email-issuance.store.ts:249 `{ charged: number }`
- `brightpath-tenant-scope-on-service-id-lookups`
  identity-invitation-accept-user-mirror.helper.ts:32 `where: { id: subjectId }`

## Float-money hits (INV-MONEY-002): not money

- `charged` is the number of system e-mails charged to a budget window
  (`system_email_budgets.charged`), a count. The raw query now returns
  `charged AS charged_count`; the store only checks `rows.length`, so behaviour
  is unchanged. `scripts/system-email-budgets.pglite.test.mjs` binds the
  shipped statement (regex on `RETURNING charged AS charged_count`) and
  asserts `charged_count` 1, 2, 3 then refusal at the ceiling on PGlite.
  Mutation: reverting the alias fails 3 of 5 PGlite tests.
- `invoice_number: number` was an object property whose value is a parameter
  named `number` (an invoice number string). The parameter is renamed
  `invoiceNumber`; no rule or ignore list was widened.

## Tenant-scope hit (INV-TENANCY-001): real predicate gap, fixed

`ensureAcceptedInviteeMirror(tx, subjectId, tenantId)` read
`public_users` by id alone (service_role, RLS bypassed) and then compared
`tenant_id` in code. It is not pre-tenant: the invitation tenant is already
known. The read is now `findFirst({ where: { id, tenant_id } })`.
Observable results are unchanged:

- mirror in this tenant -> reused, returns the subject id;
- mirror in another tenant (or tenant_id NULL) -> not read; the
  `createMany({ skipDuplicates: true })` insert (ON CONFLICT DO NOTHING)
  hits the primary key and writes nothing, so the actor is null and the row
  is never rehomed;
- no mirror -> created from the same-tenant profile, as before.

Profile lookup keeps `{ id, tenant_id }`. Tests: the mirror spec models the
table predicate; the new case asserts every `public_users` read is
`{ id: SUBJECT, tenant_id: TENANT }`. Mutation: dropping `tenant_id` from the
read fails 2 of 7 tests (the new case and "never rehomes a mirror held by
another tenant").

Verification follow-up: the unit double encodes the primary-key no-op, so
`identity-invitation-accept-user-mirror.pglite.spec.ts` runs the shipped
helper against PostgreSQL (PGlite; `id` PRIMARY KEY, `email` UNIQUE). A
mirror held by another tenant or by no tenant yields a null actor and the row
keeps its tenant; a same-tenant mirror is reused; a missing mirror is created
in the invitation tenant; an e-mail held by another identity is never merged.
Dropping the tenant predicate from the read, or returning the subject id when
zero rows are written, fails this spec as well as the unit spec.

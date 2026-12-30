# Tenant-bound legacy leaf archives

## Authority and scope

The CTO's 2026-12-09 leaf-archive worker ruling authorizes precisely two
store-only `CONTROL_PLANE` tables, owned by backend tenant-wide legacy recovery:
`batch_operations_unscoped_legacy` and `exam_timetable_slots_unscoped_legacy`.
This records that authorization contract, not an independent review of the
resulting implementation, release approval, or permission to expose an API. It
implements feature 14 FR-007/FR-014 and ADR-006 decision 5: an unknown school
must neither become a wildcard nor force deletion of historical records.

The closed-class contract uses the existing reviewed-contract mechanism in
`backend/src/common/domain-persistence-contract/scope-class.helper.ts`, like its
explicitly authorized store-only contracts. This is not migration debt or an
entry in the RLS control-plane allowlist: both tables retain a required
`tenant_id`. Their nullable `organization_id` is the original recorded value,
not an operational school scope.

## Storage and access contract

Each archive retains every source column and original id, with no foreign keys
that could cascade away historical evidence. `archived_at` is required with a
transaction-time default; `archive_reason` is required and constrained to the
source-specific closed reason set in the creating migration. The original id is
the primary key; the tenant index supports future exact-tenant recovery.

Both tables have enabled and forced RLS. PUBLIC, anon and authenticated have no
table privileges and no policy. The only policy targets service_role, and its
sole granted table privilege is SELECT. The migration owner performs the move.
No backend endpoint, application read or archive mutation is introduced.

Reading the archive needs a future, independently reviewed tenant-wide backend
operation: a server-derived exact tenant, explicit tenant-wide scope and a named
capability, never a school role or a null-leaf wildcard. Any future raw payload
projection needs its own validation and disclosure contract. For now the schema
models map only identity, tenant custody and archive metadata, as authorized by
this task's minimal schema-comparison requirement. Historical source payloads,
including legacy JSON, are preserved in SQL, not activated as new client
contracts or new application JSON extensions.

## Resolution and reason precedence

Existing non-null leaves are untouched. A missing slot leaf may resolve from its
own invigilator's same-tenant school; a missing batch leaf may resolve from its
starter's same-tenant profile school. A remaining missing leaf may resolve only
from the tenant's single school. Multiple schools never imply a choice.

After these resolutions, batch reasons are selected in order: `no_starter`,
`starter_outside_tenant` (also a missing profile), `starter_without_school`,
`organization_outside_tenant`, `organization_not_school`, then
`ambiguous_multi_school`. Slot reasons are selected in order:
`invigilator_outside_tenant`, `invigilator_without_school`,
`organization_outside_tenant`, `organization_not_school`, `no_school`, then
`ambiguous_multi_school`. The reasons explain why no deterministic resolution
was available; they do not authorize subsequent access.

## Atomicity, verification and recovery

The creating migration holds exclusive locks on sources and archives inside one
transaction. Each move is a DELETE RETURNING feeding an INSERT, so failure to
store the archived row rolls the deletion back. It compares combined source and
archive counts before and after, separately for each source and tenant, and
raises on disagreement before applying NOT NULL to the source leaves. Including
pre-existing archive counts makes retry count-conserving; a retry moves no
already archived row and preserves its timestamp and payload. An id collision
refuses the migration rather than overwriting evidence.

The populated-upgrade fixture remains unchanged. Its assertions prove all
original values for archived rows, exact resolved schools, both tenants, sibling
scopes, per-tenant counts, retry and reconnect. The required-leaf proof adds
full-payload preservation, interrupted transaction rollback, a swallowed insert
that trips conservation, actual client-role denials, service-role-only reads,
source NULL refusal, retry and later-migration replay. The student
rollback-refusal case concerns missing birth dates/gender, not leaf archival,
and retains its original meaning and assertions.

Recovery is a new reviewed migration, never a destructive archive drop. Lock
both sources and archives; remove NOT NULL from both source leaf columns; copy
every original source column and id back, omitting only archive metadata; refuse
id collisions; prove exact values and per-tenant counts. Export archives before
removing them, and remove them only after that verified copy. Keeping the
archives while rolling application code forward is safer than reversal.

-- SEC-121: manual receipt/bank references have case-insensitive identity within
-- the existing (tenant_id, kind) namespace. Preserve all original spelling and
-- append-only financial facts, including historical mixed-case references.
-- New rows, concurrent writers and alternate entry points share this index.
-- Existing case-equivalent duplicates deliberately refuse index creation:
-- an owner must reconcile the money; this migration never deletes or merges it.
-- Prisma cannot express an index on lower(reference); keep the existing
-- case-sensitive unique constraint as well. No column or amount type changes.
-- Restore path: an owner-reviewed additive migration may DROP INDEX
-- public.ledger_settlements_reference_case_insensitive_key; no facts are lost.
BEGIN;

CREATE UNIQUE INDEX ledger_settlements_reference_case_insensitive_key
  ON public.ledger_settlements (tenant_id, kind, lower(reference COLLATE "C"));

COMMIT;

-- BP-LIBRARY-RESERVE-001 (US-23.4 / FR-019): a reservation claims one eligible
-- copy or one licence allocation instead of a legacy book row.
--
-- Expand-only. library_reservations gains copy_id, licence_id and organization_id
-- (all nullable), and book_id becomes nullable so a copy- or licence-bound
-- reservation has no legacy book. Every existing row keeps its book_id and stays
-- valid under the new check. A partial unique index allows at most one active
-- reservation per copy, which is the capacity protection for the last copy. No
-- existing row is rewritten and no table is dropped. The table already has RLS
-- enabled and tenant_id; the new columns inherit that policy.
BEGIN;

ALTER TABLE public.library_reservations
  ALTER COLUMN book_id DROP NOT NULL;

ALTER TABLE public.library_reservations
  ADD COLUMN IF NOT EXISTS copy_id UUID NULL
    REFERENCES public.library_copies(id) ON DELETE NO ACTION,
  ADD COLUMN IF NOT EXISTS licence_id UUID NULL
    REFERENCES public.library_licences(id) ON DELETE NO ACTION,
  ADD COLUMN IF NOT EXISTS organization_id UUID NULL
    REFERENCES public.organizations(id) ON DELETE CASCADE;

ALTER TABLE public.library_reservations
  DROP CONSTRAINT IF EXISTS library_reservations_target_check;

ALTER TABLE public.library_reservations
  ADD CONSTRAINT library_reservations_target_check
  CHECK (
    (book_id IS NOT NULL AND copy_id IS NULL AND licence_id IS NULL)
    OR (
      book_id IS NULL
      AND num_nonnulls(copy_id, licence_id) = 1
      AND organization_id IS NOT NULL
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS library_reservations_copy_active_key
  ON public.library_reservations (copy_id)
  WHERE status = 'active' AND copy_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_library_reservations_licence
  ON public.library_reservations (licence_id)
  WHERE licence_id IS NOT NULL;

COMMIT;

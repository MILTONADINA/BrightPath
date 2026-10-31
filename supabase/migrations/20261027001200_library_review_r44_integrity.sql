-- BPA-LIBRARY (feature 23): round-44 review hardening, below the application.
--
-- Earlier library migrations are reviewed and immutable, so every correction is
-- a new object that tightens its predecessor.
--
--  1. library_loans.reservation_id is a SAME-SCOPE reference: the single-column
--     foreign key added by 20261027001100 let a loan name a reservation of
--     another tenant or school. It is replaced by a composite
--     (tenant_id, organization_id, reservation_id) key onto a new
--     (tenant_id, organization_id, id) unique key of library_reservations.
--     Loans already naming an out-of-scope reservation are recorded in
--     library_backfill_quarantine and the key is left NOT VALID (new writes are
--     checked, nothing is rewritten).
--  2. The r43 appeal and custody triggers check new rows only. Rows that
--     existed before them and break the same rules are recorded in
--     library_backfill_quarantine (reasons: appeal_amount_differs_from_fine,
--     custody_target_missing, custody_reference_missing). Nothing is deleted or
--     rewritten.
--
-- Rollback (rehearsed in tests/r23_bpa_library.test.mjs):
--   ALTER TABLE public.library_loans DROP CONSTRAINT IF EXISTS library_loans_reservation_scope_fkey;
--   ALTER TABLE public.library_loans
--     ADD CONSTRAINT library_loans_reservation_fkey FOREIGN KEY (reservation_id)
--     REFERENCES public.library_reservations(id);
--   DROP INDEX IF EXISTS public.library_reservations_scope_id_key;

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Loan -> reservation, same tenant and school.
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS library_reservations_scope_id_key
  ON public.library_reservations (tenant_id, organization_id, id);

INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT l.tenant_id, l.organization_id, 'library_loans', l.id,
       'reservation_outside_scope'
FROM public.library_loans l
WHERE l.reservation_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.library_reservations r
    WHERE r.tenant_id = l.tenant_id
      AND r.organization_id = l.organization_id
      AND r.id = l.reservation_id)
ON CONFLICT (source_table, source_id) DO NOTHING;

ALTER TABLE public.library_loans
  DROP CONSTRAINT IF EXISTS library_loans_reservation_fkey,
  DROP CONSTRAINT IF EXISTS library_loans_reservation_scope_fkey;
ALTER TABLE public.library_loans
  ADD CONSTRAINT library_loans_reservation_scope_fkey
  FOREIGN KEY (tenant_id, organization_id, reservation_id)
  REFERENCES public.library_reservations (tenant_id, organization_id, id)
  NOT VALID;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.library_loans l
    WHERE l.reservation_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.library_reservations r
        WHERE r.tenant_id = l.tenant_id
          AND r.organization_id = l.organization_id
          AND r.id = l.reservation_id)
  ) THEN
    RAISE NOTICE 'library_loans_reservation_scope_fkey left NOT VALID: stored loans name a reservation outside their tenant and school';
  ELSE
    ALTER TABLE public.library_loans
      VALIDATE CONSTRAINT library_loans_reservation_scope_fkey;
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 2. Rows that pre-date the r43 triggers.
-- ---------------------------------------------------------------------------
INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT a.tenant_id, a.organization_id, 'library_fine_appeals', a.id,
       'appeal_amount_differs_from_fine'
FROM public.library_fine_appeals a
WHERE NOT EXISTS (
  SELECT 1 FROM public.library_fine_obligations f
  WHERE f.tenant_id = a.tenant_id
    AND f.organization_id = a.organization_id
    AND f.id = a.fine_id
    AND f.amount_minor = a.disputed_amount_minor
    AND f.currency = a.currency)
ON CONFLICT (source_table, source_id) DO NOTHING;

INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT t.tenant_id, t.organization_id, 'library_custody_transitions', t.id,
       'custody_target_missing'
FROM public.library_custody_transitions t
WHERE NOT (
  (t.target_kind = 'COPY' AND EXISTS (
    SELECT 1 FROM public.library_copies c
    WHERE c.tenant_id = t.tenant_id
      AND c.organization_id = t.organization_id AND c.id = t.target_id))
  OR (t.target_kind = 'LICENCE' AND EXISTS (
    SELECT 1 FROM public.library_licences c
    WHERE c.tenant_id = t.tenant_id
      AND c.organization_id = t.organization_id AND c.id = t.target_id))
)
ON CONFLICT (source_table, source_id) DO NOTHING;

INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT t.tenant_id, t.organization_id, 'library_custody_transitions', t.id,
       'custody_reference_missing'
FROM public.library_custody_transitions t
WHERE t.reference_id IS NOT NULL
  AND NOT (
    (t.reference_kind = 'LOAN' AND EXISTS (
      SELECT 1 FROM public.library_loans r
      WHERE r.tenant_id = t.tenant_id
        AND r.organization_id = t.organization_id AND r.id = t.reference_id))
    OR (t.reference_kind = 'LOSS' AND EXISTS (
      SELECT 1 FROM public.library_losses r
      WHERE r.tenant_id = t.tenant_id
        AND r.organization_id = t.organization_id AND r.id = t.reference_id))
    OR (t.reference_kind = 'RESERVATION' AND EXISTS (
      SELECT 1 FROM public.library_reservations r
      WHERE r.tenant_id = t.tenant_id
        AND r.organization_id = t.organization_id AND r.id = t.reference_id))
  )
ON CONFLICT (source_table, source_id) DO NOTHING;

COMMIT;

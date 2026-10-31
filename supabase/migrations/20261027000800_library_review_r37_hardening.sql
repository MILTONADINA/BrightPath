-- BPA-LIBRARY (feature 23): round-37 review hardening, below the application.
--
--  1. shared_resources carries two school columns, school_id and
--     organization_id, and every access predicate reads organization_id only.
--     A row with school_id set and organization_id NULL read as tenant-wide
--     content. The two columns are reconciled (each fills the other when it is
--     NULL) and a CHECK keeps them equal from now on, so no writer, old pod
--     included, can store a school on one column only. A row whose two columns
--     name DIFFERENT schools is left untouched (organization_id stays the
--     authoritative column) and reported by a NOTICE; the CHECK is then left
--     NOT VALID so it still binds every new write.
--  2. library_intents is the idempotency ledger. service_role could UPDATE any
--     column, so operation, actor_id or digest could be rewritten after
--     commit. UPDATE is narrowed to the four columns the application changes
--     when an intent settles (outcome, result_ref, reason, updated_at), and a
--     trigger refuses a change to any identity column for every other role.
--  3. A legacy-shape hold (target_kind IS NULL) did not require
--     organization_id, so an old pod inserting during a rolling deploy stored a
--     NULL-school hold. A BEFORE INSERT trigger derives the school from the
--     title's own library_books row, and a CHECK refuses a legacy hold with no
--     school.
--  4. library_cutover_delta_backfill(tenant): the one-shot backfill of
--     20261027000100_bpa_library.sql copied the legacy borrowings once. Until a
--     tenant's `library.custody` flag flips, the legacy borrow and return
--     routes keep writing only the legacy tables, so a copy lent in that window
--     has no library_loans row and stays AVAILABLE and could be lent twice
--     after the flip. The function is re-runnable and idempotent: it closes
--     loans whose legacy borrowing was returned, opens loans for legacy open
--     borrowings that have none (taking a free generated copy), and
--     quarantines what it cannot place. Run it for the tenant immediately
--     before the flag flip (docs/database-schema.md).
--
-- Additive and re-runnable. Rollback:
--   ALTER TABLE public.shared_resources
--     DROP CONSTRAINT IF EXISTS shared_resources_school_organization_check;
--   DROP TRIGGER IF EXISTS library_intents_identity_frozen ON public.library_intents;
--   DROP FUNCTION IF EXISTS public.reject_library_intent_identity_update();
--   REVOKE UPDATE ON public.library_intents FROM service_role;
--   GRANT UPDATE ON public.library_intents TO service_role;
--   DROP TRIGGER IF EXISTS library_reservations_legacy_school ON public.library_reservations;
--   DROP FUNCTION IF EXISTS public.fill_library_legacy_reservation_school();
--   ALTER TABLE public.library_reservations
--     DROP CONSTRAINT IF EXISTS library_reservations_legacy_school_check;
--   DROP FUNCTION IF EXISTS public.library_cutover_delta_backfill(uuid);

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. shared_resources: one school, in both columns.
-- ---------------------------------------------------------------------------
UPDATE public.shared_resources
SET organization_id = school_id
WHERE organization_id IS NULL AND school_id IS NOT NULL;

UPDATE public.shared_resources
SET school_id = organization_id
WHERE school_id IS NULL AND organization_id IS NOT NULL;

ALTER TABLE public.shared_resources
  DROP CONSTRAINT IF EXISTS shared_resources_school_organization_check;
ALTER TABLE public.shared_resources
  ADD CONSTRAINT shared_resources_school_organization_check
  CHECK (school_id IS NOT DISTINCT FROM organization_id) NOT VALID;

DO $$
BEGIN
  ALTER TABLE public.shared_resources
    VALIDATE CONSTRAINT shared_resources_school_organization_check;
EXCEPTION WHEN check_violation THEN
  RAISE NOTICE 'shared_resources_school_organization_check stays NOT VALID: rows name different schools in school_id and organization_id; review them (organization_id is authoritative)';
END $$;

-- ---------------------------------------------------------------------------
-- 2. library_intents: the ledger identity is immutable after commit.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reject_library_intent_identity_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.operation IS DISTINCT FROM OLD.operation
     OR NEW.actor_id IS DISTINCT FROM OLD.actor_id
     OR NEW.digest IS DISTINCT FROM OLD.digest
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'library_intents identity columns are immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS library_intents_identity_frozen ON public.library_intents;
CREATE TRIGGER library_intents_identity_frozen
BEFORE UPDATE ON public.library_intents
FOR EACH ROW EXECUTE FUNCTION public.reject_library_intent_identity_update();

REVOKE UPDATE ON TABLE public.library_intents FROM anon, authenticated, service_role;
GRANT UPDATE (outcome, result_ref, reason, updated_at)
  ON TABLE public.library_intents TO service_role;

-- ---------------------------------------------------------------------------
-- 3. Legacy-shape holds always carry their school.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fill_library_legacy_reservation_school()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.target_kind IS NULL
     AND NEW.organization_id IS NULL
     AND NEW.book_id IS NOT NULL THEN
    SELECT b.organization_id INTO NEW.organization_id
    FROM public.library_books b
    WHERE b.id = NEW.book_id AND b.tenant_id = NEW.tenant_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS library_reservations_legacy_school ON public.library_reservations;
CREATE TRIGGER library_reservations_legacy_school
BEFORE INSERT ON public.library_reservations
FOR EACH ROW EXECUTE FUNCTION public.fill_library_legacy_reservation_school();

ALTER TABLE public.library_reservations
  DROP CONSTRAINT IF EXISTS library_reservations_legacy_school_check;
ALTER TABLE public.library_reservations
  ADD CONSTRAINT library_reservations_legacy_school_check
  CHECK (target_kind IS NOT NULL OR organization_id IS NOT NULL) NOT VALID;

DO $$
BEGIN
  ALTER TABLE public.library_reservations
    VALIDATE CONSTRAINT library_reservations_legacy_school_check;
EXCEPTION WHEN check_violation THEN
  RAISE NOTICE 'library_reservations_legacy_school_check stays NOT VALID: legacy holds with no resolvable school exist; review them';
END $$;

-- ---------------------------------------------------------------------------
-- 4. Re-runnable cutover delta backfill for one tenant.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.library_cutover_delta_backfill(p_tenant_id uuid)
RETURNS TABLE (loans_closed integer, loans_opened integer, quarantined integer)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_closed integer := 0;
  v_opened integer := 0;
  v_quarantined integer := 0;
  v_n integer;
BEGIN
  -- (a) A loan whose legacy borrowing was returned after the first backfill.
  WITH closed AS (
    UPDATE public.library_loans l
    SET returned_at = coalesce(br.returned_date::timestamptz, now()),
        returned_by = l.loaned_by,
        updated_at = now()
    FROM public.library_borrowings br
    WHERE l.tenant_id = p_tenant_id
      AND l.returned_at IS NULL
      AND br.id = l.legacy_borrowing_id
      AND br.tenant_id = l.tenant_id
      AND br.returned_date IS NOT NULL
    RETURNING l.tenant_id, l.organization_id, l.copy_id
  ), freed AS (
    UPDATE public.library_copies c
    SET custody_state = CASE WHEN t.is_active IS FALSE THEN 'RETIRED' ELSE 'AVAILABLE' END,
        retired_at = CASE WHEN t.is_active IS FALSE THEN now() END,
        updated_at = now()
    FROM closed
    LEFT JOIN LATERAL (
      SELECT b.is_active
      FROM public.library_copies cc
      JOIN public.library_books b
        ON b.id = cc.title_id AND b.tenant_id = cc.tenant_id
      WHERE cc.id = closed.copy_id
    ) t ON true
    WHERE c.id = closed.copy_id
      AND c.tenant_id = closed.tenant_id
      AND c.organization_id = closed.organization_id
      AND c.custody_state = 'ON_LOAN'
    RETURNING c.id
  )
  SELECT (SELECT count(*) FROM closed)::integer INTO v_closed;

  -- (b) An open legacy borrowing with no loan: take a free generated copy of
  -- its title, in the same school, in borrowing order.
  WITH todo AS (
    SELECT br.id AS borrowing_id, br.tenant_id, br.book_id, b.organization_id,
           br.borrower_type, br.borrower_id, br.due_date, br.created_at,
           br.updated_at, br.issued_by,
           row_number() OVER (
             PARTITION BY br.book_id
             ORDER BY br.borrowed_date, br.created_at, br.id
           ) AS rn
    FROM public.library_borrowings br
    JOIN public.library_books b
      ON b.id = br.book_id AND b.tenant_id = br.tenant_id
    WHERE br.tenant_id = p_tenant_id
      AND br.returned_date IS NULL
      AND br.borrower_type IN ('student', 'staff')
      AND NOT EXISTS (
        SELECT 1 FROM public.library_loans l
        WHERE l.tenant_id = br.tenant_id AND l.legacy_borrowing_id = br.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.library_backfill_quarantine q
        WHERE q.source_table = 'library_borrowings' AND q.source_id = br.id
      )
  ), free AS (
    SELECT c.id, c.title_id, c.organization_id,
           row_number() OVER (
             PARTITION BY c.title_id ORDER BY c.copy_identifier
           ) AS rn
    FROM public.library_copies c
    WHERE c.tenant_id = p_tenant_id
      AND c.generated
      AND c.custody_state = 'AVAILABLE'
  ), paired AS (
    SELECT t.*, f.id AS copy_id
    FROM todo t
    JOIN free f
      ON f.title_id = t.book_id
     AND f.organization_id = t.organization_id
     AND f.rn = t.rn
  ), ins AS (
    INSERT INTO public.library_loans (
      tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on,
      loaned_at, loaned_by, intent_id, legacy_borrowing_id, created_at,
      updated_at
    )
    SELECT p.tenant_id, p.organization_id, p.copy_id, p.borrower_type,
           p.borrower_id, p.due_date, p.created_at, p.issued_by,
           gen_random_uuid(), p.borrowing_id, p.created_at, p.updated_at
    FROM paired p
    RETURNING copy_id
  ), taken AS (
    UPDATE public.library_copies c
    SET custody_state = 'ON_LOAN', updated_at = now()
    FROM ins
    WHERE c.id = ins.copy_id
    RETURNING c.id
  )
  SELECT (SELECT count(*) FROM ins)::integer INTO v_opened;

  -- (c) Whatever is still without a loan is quarantined for review, never
  -- dropped and never defaulted onto a copy.
  INSERT INTO public.library_backfill_quarantine (
    tenant_id, organization_id, source_table, source_id, reason
  )
  SELECT br.tenant_id, b.organization_id, 'library_borrowings', br.id,
         CASE
           WHEN b.id IS NULL THEN 'title_unresolved'
           WHEN br.borrower_type NOT IN ('student', 'staff')
             THEN 'borrower_type_unsupported'
           ELSE 'no_available_copy'
         END
  FROM public.library_borrowings br
  LEFT JOIN public.library_books b
    ON b.id = br.book_id AND b.tenant_id = br.tenant_id
  WHERE br.tenant_id = p_tenant_id
    AND br.returned_date IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.library_loans l
      WHERE l.tenant_id = br.tenant_id AND l.legacy_borrowing_id = br.id
    )
  ON CONFLICT (source_table, source_id) DO NOTHING;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_quarantined := v_n;

  RETURN QUERY SELECT v_closed, v_opened, v_quarantined;
END;
$$;

REVOKE ALL ON FUNCTION public.library_cutover_delta_backfill(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.library_cutover_delta_backfill(uuid)
  TO service_role;

COMMIT;

-- BPA-LIBRARY (feature 23): round-38 review hardening, below the application.
--
-- 20261027000800_library_review_r37_hardening.sql is reviewed and immutable, so
-- every correction below is a new object that replaces or tightens its
-- predecessor.
--
--  1. shared_resources: the school-column CHECK of r37 could stay NOT VALID, and
--     a NOT VALID CHECK is still evaluated on every UPDATE, so publishing a row
--     whose two columns disagreed would have failed. The two columns are now
--     equalised (organization_id is authoritative, as in every access
--     predicate), a row naming a school outside its own tenant is quarantined
--     and unpublished (fail closed), and the CHECK is added VALIDATED.
--  2. library_reservations: a legacy-shape hold must carry its school INSIDE
--     library_reservations_shape_check (the r37 NOT VALID side-check is
--     dropped), legacy holds are backfilled once more, and a hold that still
--     has no school aborts this migration instead of leaving a NOT VALID check.
--  3. Polymorphic references get a database check where one is possible:
--     library_fine_obligations.source_id / loan_id shape and existence of the
--     source and the borrower agreeing with the loan; library_reservations.
--     target_id naming a copy or licence of the same tenant and school.
--  4. library_cutover_delta_backfill(tenant) is replaced. It now
--       - creates the title and the generated copies of a legacy book added or
--         enlarged after the first backfill (bounded per run), so a copy lent
--         in the window is never left AVAILABLE;
--       - re-pairs borrowings quarantined earlier as `no_available_copy` and
--         removes their quarantine row once resolved;
--       - writes the custody ledger (REGISTER, LOAN, RETURN), bumps the copy
--         version, and records the system actor, not the lender, as returner;
--       - relinks legacy fine obligations to the loan it just opened;
--       - reports the LIVE number of unresolved open borrowings and of legacy
--         fines whose status moved after the backfill, so a re-run can show
--         that work is still outstanding.
--     It is SECURITY DEFINER because service_role has SELECT only on the
--     quarantine table; EXECUTE stays with service_role alone.
--
-- Rollback:
--   DROP FUNCTION IF EXISTS public.library_cutover_delta_backfill(uuid);
--   (re-run 20261027000800 section 4 to restore the r37 function)
--   DROP TRIGGER IF EXISTS library_reservations_target_exists ON public.library_reservations;
--   DROP FUNCTION IF EXISTS public.reject_library_reservation_dangling_target();
--   DROP TRIGGER IF EXISTS library_fine_obligations_source_exists ON public.library_fine_obligations;
--   DROP FUNCTION IF EXISTS public.reject_library_fine_dangling_source();
--   ALTER TABLE public.library_fine_obligations
--     DROP CONSTRAINT IF EXISTS library_fine_obligations_source_shape_check;
--   ALTER TABLE public.library_reservations
--     DROP CONSTRAINT IF EXISTS library_reservations_shape_check;  -- then re-add the original shape

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. shared_resources: one school in both columns, VALIDATED.
-- ---------------------------------------------------------------------------
UPDATE public.shared_resources
SET organization_id = school_id
WHERE organization_id IS NULL AND school_id IS NOT NULL;

-- The overwritten school_id is recorded before it is lost: the reason carries
-- the old value ("school_id_was:<uuid>" / "school_id_was:null").
INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT r.tenant_id, NULL, 'shared_resources', r.id,
       'school_id_was:' || coalesce(r.school_id::text, 'null')
FROM public.shared_resources r
WHERE r.school_id IS DISTINCT FROM r.organization_id
ON CONFLICT (source_table, source_id) DO NOTHING;

UPDATE public.shared_resources
SET school_id = organization_id
WHERE school_id IS DISTINCT FROM organization_id;

INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT r.tenant_id, NULL, 'shared_resources', r.id, 'school_outside_tenant'
FROM public.shared_resources r
WHERE r.organization_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.tenant_id = r.tenant_id AND o.id = r.organization_id
  )
ON CONFLICT (source_table, source_id) DO NOTHING;

UPDATE public.shared_resources r
SET is_published = false
WHERE r.is_published
  AND r.organization_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.tenant_id = r.tenant_id AND o.id = r.organization_id
  );

ALTER TABLE public.shared_resources
  DROP CONSTRAINT IF EXISTS shared_resources_school_organization_check;
ALTER TABLE public.shared_resources
  ADD CONSTRAINT shared_resources_school_organization_check
  CHECK (school_id IS NOT DISTINCT FROM organization_id);

-- ---------------------------------------------------------------------------
-- 2. Legacy-shape holds carry their school inside the shape check.
-- ---------------------------------------------------------------------------
UPDATE public.library_reservations r
SET organization_id = b.organization_id
FROM public.library_books b
WHERE r.target_kind IS NULL
  AND r.organization_id IS NULL
  AND b.id = r.book_id
  AND b.tenant_id = r.tenant_id;

ALTER TABLE public.library_reservations
  DROP CONSTRAINT IF EXISTS library_reservations_legacy_school_check;

DO $$
DECLARE
  v_orphans integer;
BEGIN
  SELECT count(*) INTO v_orphans
  FROM public.library_reservations
  WHERE target_kind IS NULL AND organization_id IS NULL;
  IF v_orphans > 0 THEN
    RAISE EXCEPTION 'library_reservations: % legacy hold(s) name no book of their own tenant and have no school; resolve them before applying this migration', v_orphans
      USING ERRCODE = '23514';
  END IF;
END $$;

ALTER TABLE public.library_reservations
  DROP CONSTRAINT IF EXISTS library_reservations_shape_check;
ALTER TABLE public.library_reservations
  ADD CONSTRAINT library_reservations_shape_check CHECK (
    (
      target_kind IS NULL
      AND book_id IS NOT NULL
    )
    OR (
      target_kind IS NOT NULL
      AND target_id IS NOT NULL
      AND book_id IS NULL
      AND organization_id IS NOT NULL
      AND intent_id IS NOT NULL
      AND (student_id IS NOT NULL) <> (staff_id IS NOT NULL)
      AND status IS NOT NULL
      AND status IN ('active', 'cancelled', 'expired', 'fulfilled')
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Polymorphic references.
-- ---------------------------------------------------------------------------
-- A hold's target names a copy or licence of its own tenant and school.
CREATE OR REPLACE FUNCTION public.reject_library_reservation_dangling_target()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.target_kind = 'COPY' AND NOT EXISTS (
    SELECT 1 FROM public.library_copies c
    WHERE c.tenant_id = NEW.tenant_id
      AND c.organization_id = NEW.organization_id
      AND c.id = NEW.target_id
  ) THEN
    RAISE EXCEPTION 'a library hold must name a copy of its own tenant and school'
      USING ERRCODE = '23503';
  END IF;
  IF NEW.target_kind = 'LICENCE' AND NOT EXISTS (
    SELECT 1 FROM public.library_licences l
    WHERE l.tenant_id = NEW.tenant_id
      AND l.organization_id = NEW.organization_id
      AND l.id = NEW.target_id
  ) THEN
    RAISE EXCEPTION 'a library hold must name a licence of its own tenant and school'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS library_reservations_target_exists ON public.library_reservations;
CREATE TRIGGER library_reservations_target_exists
BEFORE INSERT OR UPDATE OF target_kind, target_id, organization_id
ON public.library_reservations
FOR EACH ROW WHEN (NEW.target_kind IS NOT NULL)
EXECUTE FUNCTION public.reject_library_reservation_dangling_target();

-- An obligation's source is a loan (source_id = loan_id), a loss, or a legacy
-- borrowing that has no loan; its borrower is the borrower of that loan.
ALTER TABLE public.library_fine_obligations
  DROP CONSTRAINT IF EXISTS library_fine_obligations_source_shape_check;
ALTER TABLE public.library_fine_obligations
  ADD CONSTRAINT library_fine_obligations_source_shape_check CHECK (
    (source_kind = 'LOAN' AND loan_id IS NOT NULL AND source_id = loan_id)
    OR (source_kind = 'LOSS' AND loan_id IS NULL)
    OR (source_kind = 'LOAN' AND loan_id IS NULL AND legacy_fine_id IS NOT NULL)
  );

CREATE OR REPLACE FUNCTION public.reject_library_fine_dangling_source()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_loan_id uuid;
  v_type text;
  v_borrower uuid;
BEGIN
  IF NEW.source_kind = 'LOSS' THEN
    SELECT s.loan_id INTO v_loan_id
    FROM public.library_losses s
    WHERE s.tenant_id = NEW.tenant_id
      AND s.organization_id = NEW.organization_id
      AND s.id = NEW.source_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'a library fine must name a loss of its own tenant and school'
        USING ERRCODE = '23503';
    END IF;
  ELSIF NEW.loan_id IS NOT NULL THEN
    v_loan_id := NEW.loan_id;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.library_borrowings br
    WHERE br.tenant_id = NEW.tenant_id AND br.id = NEW.source_id
  ) THEN
    RAISE EXCEPTION 'a legacy library fine must name a borrowing of its own tenant'
      USING ERRCODE = '23503';
  END IF;

  IF v_loan_id IS NOT NULL THEN
    SELECT l.borrower_type, l.borrower_id INTO v_type, v_borrower
    FROM public.library_loans l
    WHERE l.tenant_id = NEW.tenant_id
      AND l.organization_id = NEW.organization_id
      AND l.id = v_loan_id;
    IF FOUND AND (NEW.borrower_type <> v_type OR NEW.borrower_id <> v_borrower) THEN
      RAISE EXCEPTION 'a library fine is charged to the borrower of its loan'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS library_fine_obligations_source_exists ON public.library_fine_obligations;
CREATE TRIGGER library_fine_obligations_source_exists
BEFORE INSERT ON public.library_fine_obligations
FOR EACH ROW EXECUTE FUNCTION public.reject_library_fine_dangling_source();

-- ---------------------------------------------------------------------------
-- 4. Re-runnable cutover delta backfill for one tenant (replaces r37).
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.library_cutover_delta_backfill(uuid);

CREATE FUNCTION public.library_cutover_delta_backfill(p_tenant_id uuid)
RETURNS TABLE (
  loans_closed integer,
  loans_opened integer,
  copies_created integer,
  unresolved integer,
  fines_diverged integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  c_system CONSTANT uuid := '00000000-0000-0000-0000-000000000000';
  -- Copies one run may create for one title; a larger gap is closed by re-running.
  c_max_new_copies CONSTANT integer := 10000;
  v_closed integer := 0;
  v_opened integer := 0;
  v_created integer := 0;
  v_unresolved integer := 0;
  v_diverged integer := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = p_tenant_id) THEN
    RAISE EXCEPTION 'unknown tenant' USING ERRCODE = '23503';
  END IF;
  -- Serialise runs for one tenant; the legacy routes take no such lock, so the
  -- procedure is run in the cutover window, immediately before the flag flips.
  PERFORM pg_advisory_xact_lock(
    hashtextextended('library_cutover_delta_backfill:' || p_tenant_id::text, 0)
  );

  -- (a) A loan whose legacy borrowing was returned after the first backfill.
  WITH due AS (
    SELECT l.id AS loan_id,
           coalesce(br.returned_date::timestamptz, now()) AS returned_at
    FROM public.library_loans l
    JOIN public.library_borrowings br
      ON br.id = l.legacy_borrowing_id AND br.tenant_id = l.tenant_id
    WHERE l.tenant_id = p_tenant_id
      AND l.returned_at IS NULL
      AND br.returned_date IS NOT NULL
  ), closed AS (
    UPDATE public.library_loans l
    SET returned_at = d.returned_at,
        returned_by = c_system,
        return_intent_id = gen_random_uuid(),
        updated_at = now()
    FROM due d
    WHERE l.id = d.loan_id AND l.tenant_id = p_tenant_id
    RETURNING l.id, l.tenant_id, l.organization_id, l.copy_id, l.return_intent_id
  ), freed AS (
    UPDATE public.library_copies c
    SET custody_state = CASE
          WHEN (SELECT bk.is_active FROM public.library_books bk
                WHERE bk.id = c.title_id AND bk.tenant_id = c.tenant_id) IS FALSE
            THEN 'RETIRED' ELSE 'AVAILABLE' END,
        retired_at = CASE
          WHEN (SELECT bk.is_active FROM public.library_books bk
                WHERE bk.id = c.title_id AND bk.tenant_id = c.tenant_id) IS FALSE
            THEN now() END,
        version = c.version + 1,
        updated_at = now()
    FROM closed cl
    WHERE c.id = cl.copy_id
      AND c.tenant_id = cl.tenant_id
      AND c.organization_id = cl.organization_id
      AND c.custody_state = 'ON_LOAN'
    RETURNING c.id, c.tenant_id, c.organization_id, c.custody_state, c.version,
              cl.id AS loan_id, cl.return_intent_id
  ), ledger AS (
    INSERT INTO public.library_custody_transitions (
      tenant_id, organization_id, target_kind, target_id, event, from_state,
      to_state, outcome, expected_version, resulting_version, intent_id,
      actor_id, reference_kind, reference_id
    )
    SELECT f.tenant_id, f.organization_id, 'COPY', f.id, 'RETURN', 'ON_LOAN',
           f.custody_state, 'COMMITTED', f.version - 1, f.version,
           f.return_intent_id, c_system, 'LOAN', f.loan_id
    FROM freed f
    RETURNING 1
  )
  SELECT (SELECT count(*) FROM closed)::integer INTO v_closed;

  -- (b) A book added through the legacy routes after the first backfill has no
  -- title yet.
  INSERT INTO public.library_titles (
    id, tenant_id, organization_id, title, author, isbn, publisher,
    publication_year, edition, category, subject, language, legacy_book_id,
    created_at, updated_at
  )
  SELECT b.id, b.tenant_id, b.organization_id, b.title, b.author, b.isbn,
         b.publisher,
         CASE WHEN b.publication_year BETWEEN 1000 AND 2100
              THEN b.publication_year END,
         b.edition, b.category, b.subject, coalesce(b.language, 'en'), b.id,
         b.created_at, b.updated_at
  FROM public.library_books b
  WHERE b.tenant_id = p_tenant_id
    AND NOT EXISTS (
      SELECT 1 FROM public.library_titles t
      WHERE t.tenant_id = b.tenant_id
        AND (t.id = b.id OR t.legacy_book_id = b.id)
    );

  -- (c) Generated copies for what the legacy side now says is physically there:
  -- the larger of total_copies and the open borrowings. A copy that is out but
  -- has no borrowing the loan step can place (an unsupported borrower type) is
  -- created ON_LOAN directly, so it can never be lent a second time.
  WITH open_stats AS (
    SELECT br.book_id,
           count(*) AS open_all,
           count(*) FILTER (
             WHERE br.borrower_type IN ('student', 'staff')
               AND NOT EXISTS (
                 SELECT 1 FROM public.library_loans l
                 WHERE l.tenant_id = br.tenant_id
                   AND l.legacy_borrowing_id = br.id)
           ) AS sup_unplaced
    FROM public.library_borrowings br
    WHERE br.tenant_id = p_tenant_id AND br.returned_date IS NULL
    GROUP BY br.book_id
  ), copy_stats AS (
    SELECT c.title_id, c.organization_id,
           count(*) AS have,
           count(*) FILTER (WHERE c.custody_state = 'ON_LOAN') AS g_on,
           count(*) FILTER (WHERE c.custody_state = 'AVAILABLE') AS avail,
           coalesce(max(substring(c.copy_identifier FROM '[0-9]{10}$')::integer)
             FILTER (WHERE c.copy_identifier ~ '^LEGACY-[0-9A-F]{32}-[0-9]{10}$'), 0)
             AS max_n
    FROM public.library_copies c
    WHERE c.tenant_id = p_tenant_id AND c.generated
    GROUP BY c.title_id, c.organization_id
  ), base AS (
    SELECT b.id AS book_id, b.tenant_id, b.organization_id, b.is_active,
           b.condition, b.shelf_location, b.created_at,
           coalesce(o.open_all, 0)::integer AS open_all,
           coalesce(o.sup_unplaced, 0)::integer AS sup_unplaced,
           coalesce(s.have, 0)::integer AS have,
           coalesce(s.g_on, 0)::integer AS g_on,
           coalesce(s.avail, 0)::integer AS avail,
           coalesce(s.max_n, 0)::integer AS max_n,
           CASE WHEN b.total_copies BETWEEN 0 AND 1000000
                THEN b.total_copies ELSE 0 END AS total
    FROM public.library_books b
    JOIN public.library_titles t
      ON t.id = b.id AND t.tenant_id = b.tenant_id
     AND t.organization_id = b.organization_id
    LEFT JOIN open_stats o ON o.book_id = b.id
    LEFT JOIN copy_stats s
      ON s.title_id = b.id AND s.organization_id = b.organization_id
    WHERE b.tenant_id = p_tenant_id
  ), plan AS (
    SELECT x.*,
           least(
             c_max_new_copies,
             greatest(
               greatest(x.total, x.open_all) - x.have,
               x.short + x.extra_on,
               0
             )
           )::integer AS to_create
    FROM (
      SELECT bs.*,
             greatest(greatest(bs.open_all - bs.g_on, 0) - bs.sup_unplaced, 0)
               AS extra_on,
             greatest(bs.sup_unplaced - bs.avail, 0) AS short
      FROM base bs
    ) x
  ), ins AS (
    INSERT INTO public.library_copies (
      tenant_id, organization_id, title_id, copy_identifier, condition,
      shelf_location, custody_state, retired_at, generated, created_at,
      updated_at
    )
    SELECT p.tenant_id, p.organization_id, p.book_id,
           'LEGACY-' || upper(replace(p.book_id::text, '-', '')) || '-'
             || lpad((p.max_n + g.i)::text, 10, '0'),
           coalesce(nullif(btrim(p.condition), ''), 'good'),
           p.shelf_location,
           CASE
             WHEN g.i <= p.extra_on THEN 'ON_LOAN'
             WHEN p.is_active IS NOT FALSE OR g.i - p.extra_on <= p.short
               THEN 'AVAILABLE'
             ELSE 'RETIRED'
           END,
           CASE
             WHEN g.i > p.extra_on AND p.is_active IS FALSE
                  AND g.i - p.extra_on > p.short THEN now()
           END,
           true, now(), now()
    FROM plan p
    CROSS JOIN LATERAL generate_series(1, p.to_create) AS g(i)
    ON CONFLICT (tenant_id, organization_id, copy_identifier) DO NOTHING
    RETURNING id, tenant_id, organization_id, custody_state
  ), ledger AS (
    INSERT INTO public.library_custody_transitions (
      tenant_id, organization_id, target_kind, target_id, event, from_state,
      to_state, outcome, expected_version, resulting_version, intent_id,
      actor_id
    )
    SELECT i.tenant_id, i.organization_id, 'COPY', i.id, 'REGISTER', NULL,
           i.custody_state, 'COMMITTED', NULL, 1, gen_random_uuid(), c_system
    FROM ins i
    RETURNING 1
  )
  SELECT (SELECT count(*) FROM ins)::integer INTO v_created;

  -- (d) An open legacy borrowing with no loan takes a free generated copy of
  -- its title in the same school, in borrowing order. A borrowing quarantined
  -- earlier is placed too when a copy is free now.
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
    RETURNING id, tenant_id, organization_id, copy_id, loaned_by, intent_id
  ), taken AS (
    UPDATE public.library_copies c
    SET custody_state = 'ON_LOAN', version = c.version + 1, updated_at = now()
    FROM ins
    WHERE c.id = ins.copy_id AND c.custody_state = 'AVAILABLE'
    RETURNING c.id, c.tenant_id, c.organization_id, c.version,
              ins.id AS loan_id, ins.loaned_by, ins.intent_id
  ), ledger AS (
    INSERT INTO public.library_custody_transitions (
      tenant_id, organization_id, target_kind, target_id, event, from_state,
      to_state, outcome, expected_version, resulting_version, intent_id,
      actor_id, reference_kind, reference_id
    )
    SELECT k.tenant_id, k.organization_id, 'COPY', k.id, 'LOAN', 'AVAILABLE',
           'ON_LOAN', 'COMMITTED', k.version - 1, k.version, k.intent_id,
           k.loaned_by, 'LOAN', k.loan_id
    FROM taken k
    RETURNING 1
  )
  SELECT (SELECT count(*) FROM ins)::integer INTO v_opened;

  -- (e) A legacy fine on a borrowing that now has a loan names that loan.
  UPDATE public.library_fine_obligations o
  SET source_id = l.id, loan_id = l.id
  FROM public.library_loans l
  WHERE o.tenant_id = p_tenant_id
    AND o.legacy_fine_id IS NOT NULL
    AND o.source_kind = 'LOAN'
    AND o.loan_id IS NULL
    AND l.tenant_id = o.tenant_id
    AND l.organization_id = o.organization_id
    AND l.legacy_borrowing_id = o.source_id;

  -- (f) Quarantine bookkeeping: a placed or returned borrowing is resolved; what
  -- is still without a loan is recorded, never dropped and never defaulted.
  DELETE FROM public.library_backfill_quarantine q
  WHERE q.tenant_id = p_tenant_id
    AND q.source_table = 'library_borrowings'
    AND (
      EXISTS (
        SELECT 1 FROM public.library_loans l
        WHERE l.tenant_id = q.tenant_id AND l.legacy_borrowing_id = q.source_id)
      OR EXISTS (
        SELECT 1 FROM public.library_borrowings br
        WHERE br.tenant_id = q.tenant_id AND br.id = q.source_id
          AND br.returned_date IS NOT NULL)
    );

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

  SELECT count(*)::integer INTO v_unresolved
  FROM public.library_borrowings br
  WHERE br.tenant_id = p_tenant_id
    AND br.returned_date IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.library_loans l
      WHERE l.tenant_id = br.tenant_id AND l.legacy_borrowing_id = br.id
    );

  -- (g) A legacy fine whose status moved after the backfill (paid or waived)
  -- is still an ASSESSED obligation here. Payment is recorded only in the
  -- finance ledger and a waiver is an appeal decision, so the obligation is
  -- never changed by this procedure: it is surfaced for the school to decide.
  INSERT INTO public.library_backfill_quarantine (
    tenant_id, organization_id, source_table, source_id, reason
  )
  SELECT o.tenant_id, o.organization_id, 'library_fines', o.legacy_fine_id,
         'legacy_fine_status_changed'
  FROM public.library_fine_obligations o
  JOIN public.library_fines f
    ON f.id = o.legacy_fine_id AND f.tenant_id = o.tenant_id
  WHERE o.tenant_id = p_tenant_id
    AND o.state = 'ASSESSED'
    AND f.status IS DISTINCT FROM 'pending'
  ON CONFLICT (source_table, source_id) DO NOTHING;

  SELECT count(*)::integer INTO v_diverged
  FROM public.library_fine_obligations o
  JOIN public.library_fines f
    ON f.id = o.legacy_fine_id AND f.tenant_id = o.tenant_id
  WHERE o.tenant_id = p_tenant_id
    AND o.state = 'ASSESSED'
    AND f.status IS DISTINCT FROM 'pending';

  RETURN QUERY SELECT v_closed, v_opened, v_created, v_unresolved, v_diverged;
END;
$$;

REVOKE ALL ON FUNCTION public.library_cutover_delta_backfill(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.library_cutover_delta_backfill(uuid)
  TO service_role;

COMMIT;

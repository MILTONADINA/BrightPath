-- BPA-LIBRARY (feature 23): round-43 review hardening, below the application.
--
-- Earlier library migrations are reviewed and immutable, so every correction is
-- a new object that tightens its predecessor.
--
--  1. Fine borrower consistency on UPDATE, not on INSERT only: a relink that
--     sets loan_id / source_id (or changes the borrower) is checked by the same
--     function as an insert. library_cutover_delta_backfill relinks only a fine
--     whose borrower IS the loan's borrower. Fines already relinked to a loan of
--     a different borrower are recorded in library_backfill_quarantine.
--  2. library_fine_appeals.disputed_amount_minor / currency equal the obligation's.
--  3. library_custody_transitions.target_id / reference_id name a real,
--     same-scope row (deferred constraint triggers: the ledger row may be written
--     before or after its target inside one transaction); reference_kind is a
--     closed set and travels with reference_id.
--  4. library_loans.reservation_id is a foreign key; library_loss_versions.
--     supersedes_version names an existing earlier version of the SAME loss.
--
-- Rollback (rehearsed in tests/r23_bpa_library.test.mjs):
--   DROP TRIGGER IF EXISTS library_fine_obligations_relink_check ON public.library_fine_obligations;
--   DROP TRIGGER IF EXISTS library_fine_appeals_obligation_match ON public.library_fine_appeals;
--   DROP FUNCTION IF EXISTS public.reject_library_appeal_obligation_mismatch();
--   DROP TRIGGER IF EXISTS library_custody_transitions_target_exists ON public.library_custody_transitions;
--   DROP FUNCTION IF EXISTS public.reject_library_custody_dangling_ref();
--   ALTER TABLE public.library_custody_transitions
--     DROP CONSTRAINT IF EXISTS library_custody_transitions_reference_check;
--   ALTER TABLE public.library_loans DROP CONSTRAINT IF EXISTS library_loans_reservation_fkey;
--   ALTER TABLE public.library_loss_versions
--     DROP CONSTRAINT IF EXISTS library_loss_versions_supersedes_fkey,
--     DROP CONSTRAINT IF EXISTS library_loss_versions_supersedes_check;
--   (and re-apply 20261027000900's library_cutover_delta_backfill)

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Borrower consistency on relink.
-- ---------------------------------------------------------------------------
INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT o.tenant_id, o.organization_id, 'library_fine_obligations', o.id,
       'fine_borrower_differs_from_loan'
FROM public.library_fine_obligations o
JOIN public.library_loans l
  ON l.tenant_id = o.tenant_id
 AND l.organization_id = o.organization_id
 AND l.id = o.loan_id
WHERE (o.borrower_type <> l.borrower_type OR o.borrower_id <> l.borrower_id)
ON CONFLICT (source_table, source_id) DO NOTHING;

DROP TRIGGER IF EXISTS library_fine_obligations_relink_check ON public.library_fine_obligations;
CREATE TRIGGER library_fine_obligations_relink_check
BEFORE UPDATE OF source_kind, source_id, loan_id, borrower_type, borrower_id
ON public.library_fine_obligations
FOR EACH ROW
WHEN (
  OLD.source_kind IS DISTINCT FROM NEW.source_kind
  OR OLD.source_id IS DISTINCT FROM NEW.source_id
  OR OLD.loan_id IS DISTINCT FROM NEW.loan_id
  OR OLD.borrower_type IS DISTINCT FROM NEW.borrower_type
  OR OLD.borrower_id IS DISTINCT FROM NEW.borrower_id
)
EXECUTE FUNCTION public.reject_library_fine_dangling_source();

-- ---------------------------------------------------------------------------
-- 2. An appeal disputes the obligation's own amount and currency.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reject_library_appeal_obligation_mismatch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.library_fine_obligations f
    WHERE f.tenant_id = NEW.tenant_id
      AND f.organization_id = NEW.organization_id
      AND f.id = NEW.fine_id
      AND f.amount_minor = NEW.disputed_amount_minor
      AND f.currency = NEW.currency
  ) THEN
    RAISE EXCEPTION 'a library fine appeal disputes the amount and currency of its obligation'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS library_fine_appeals_obligation_match ON public.library_fine_appeals;
CREATE TRIGGER library_fine_appeals_obligation_match
BEFORE INSERT OR UPDATE OF fine_id, disputed_amount_minor, currency
ON public.library_fine_appeals
FOR EACH ROW EXECUTE FUNCTION public.reject_library_appeal_obligation_mismatch();

-- ---------------------------------------------------------------------------
-- 3. Custody ledger references.
-- ---------------------------------------------------------------------------
ALTER TABLE public.library_custody_transitions
  DROP CONSTRAINT IF EXISTS library_custody_transitions_reference_check;
ALTER TABLE public.library_custody_transitions
  ADD CONSTRAINT library_custody_transitions_reference_check CHECK (
    (reference_kind IS NULL AND reference_id IS NULL)
    OR (reference_kind IS NOT NULL
        AND reference_kind IN ('LOAN', 'LOSS', 'RESERVATION')
        AND reference_id IS NOT NULL)
  );

CREATE OR REPLACE FUNCTION public.reject_library_custody_dangling_ref()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (
    (NEW.target_kind = 'COPY' AND EXISTS (
      SELECT 1 FROM public.library_copies c
      WHERE c.tenant_id = NEW.tenant_id
        AND c.organization_id = NEW.organization_id AND c.id = NEW.target_id))
    OR (NEW.target_kind = 'LICENCE' AND EXISTS (
      SELECT 1 FROM public.library_licences c
      WHERE c.tenant_id = NEW.tenant_id
        AND c.organization_id = NEW.organization_id AND c.id = NEW.target_id))
  ) THEN
    RAISE EXCEPTION 'a custody transition must name a copy or licence of its own tenant and school'
      USING ERRCODE = '23503';
  END IF;
  IF NEW.reference_id IS NOT NULL AND NOT (
    (NEW.reference_kind = 'LOAN' AND EXISTS (
      SELECT 1 FROM public.library_loans r
      WHERE r.tenant_id = NEW.tenant_id
        AND r.organization_id = NEW.organization_id AND r.id = NEW.reference_id))
    OR (NEW.reference_kind = 'LOSS' AND EXISTS (
      SELECT 1 FROM public.library_losses r
      WHERE r.tenant_id = NEW.tenant_id
        AND r.organization_id = NEW.organization_id AND r.id = NEW.reference_id))
    OR (NEW.reference_kind = 'RESERVATION' AND EXISTS (
      SELECT 1 FROM public.library_reservations r
      WHERE r.tenant_id = NEW.tenant_id
        AND r.organization_id = NEW.organization_id AND r.id = NEW.reference_id))
  ) THEN
    RAISE EXCEPTION 'a custody transition must reference a row of its own tenant and school'
      USING ERRCODE = '23503';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS library_custody_transitions_target_exists ON public.library_custody_transitions;
CREATE CONSTRAINT TRIGGER library_custody_transitions_target_exists
AFTER INSERT ON public.library_custody_transitions
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.reject_library_custody_dangling_ref();

-- ---------------------------------------------------------------------------
-- 4. Loan -> reservation and loss version -> superseded version.
-- ---------------------------------------------------------------------------
ALTER TABLE public.library_loans
  DROP CONSTRAINT IF EXISTS library_loans_reservation_fkey;
ALTER TABLE public.library_loans
  ADD CONSTRAINT library_loans_reservation_fkey FOREIGN KEY (reservation_id)
  REFERENCES public.library_reservations(id);

ALTER TABLE public.library_loss_versions
  DROP CONSTRAINT IF EXISTS library_loss_versions_supersedes_fkey,
  DROP CONSTRAINT IF EXISTS library_loss_versions_supersedes_check;
ALTER TABLE public.library_loss_versions
  ADD CONSTRAINT library_loss_versions_supersedes_check
    CHECK (supersedes_version IS NULL OR supersedes_version < version),
  ADD CONSTRAINT library_loss_versions_supersedes_fkey
    FOREIGN KEY (loss_id, supersedes_version)
    REFERENCES public.library_loss_versions(loss_id, version);

-- ---------------------------------------------------------------------------
-- 5. Re-runnable cutover delta backfill for one tenant (replaces r38).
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
    AND l.legacy_borrowing_id = o.source_id
    -- A fine is charged to the borrower of its loan (r43 finding 3): a legacy
    -- fine whose borrower differs is never relinked; it is quarantined below.
    AND l.borrower_type = o.borrower_type
    AND l.borrower_id = o.borrower_id;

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

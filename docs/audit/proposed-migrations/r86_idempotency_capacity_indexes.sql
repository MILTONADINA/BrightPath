-- R86 idempotency + capacity — OWNER-GATED, PROPOSE-ONLY (do NOT place in
-- supabase/migrations/; a file there auto-applies on deploy). Makes the three
-- R86 application-level dedup guards race-proof (closes the read-then-insert
-- TOCTOU window) and speeds the two new capacity recounts. Each unique index
-- mirrors the tenant-scoped natural key the service now checks before create;
-- the partial WHERE keeps soft-deleted / terminal-status rows from colliding.
--
-- Each UNIQUE block has a pre-flight query that MUST return 0 rows before the
-- CREATE (existing duplicates have to be merged first or the index build fails).

-- ── R86-01 financial/fee-structures idempotency (MED) ──────────────────────
-- Service key: { tenant_id, academic_year_id, name, category,
-- grade_level_id (?? null) } over active, non-deleted rows. grade_level_id is
-- nullable; COALESCE to the zero-UUID so two "school-wide" (NULL grade) rows
-- with the same name/category still collide. Partial on is_active so a
-- deactivated fee can be re-created. (Same key as r85_idempotency_unique_indexes
-- R85-01 — kept here too for self-contained review; CREATE … IF NOT EXISTS is
-- safe if r85 already shipped it.)
--   SELECT tenant_id, academic_year_id, name, category,
--          COALESCE(grade_level_id, '00000000-0000-0000-0000-000000000000')
--     FROM public.fee_structures WHERE is_active = true AND deleted_at IS NULL
--     GROUP BY 1,2,3,4,5 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS fee_structures_natural_key_uniq
  ON public.fee_structures (
    tenant_id,
    academic_year_id,
    name,
    category,
    COALESCE(grade_level_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE is_active = true AND deleted_at IS NULL;

-- ── R86-02 institution/university-applications idempotency (MED) ────────────
-- Service key (as STORED): { tenant_id, student_id, university_name,
-- program_applied }. All four are NOT NULL on the create path (program_applied
-- defaults to 'General'), so a plain (non-partial) unique index suffices.
--   SELECT tenant_id, student_id, university_name, program_applied, count(*)
--     FROM public.university_applications
--     GROUP BY 1,2,3,4 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS university_applications_natural_key_uniq
  ON public.university_applications (
    tenant_id,
    student_id,
    university_name,
    program_applied
  );

-- ── R86-03 tvet/industry-attachments idempotency (MED) ─────────────────────
-- Service key: { tenant_id, enrollment_id, company_name, start_date } limited
-- to non-terminal statuses (a completed/rejected/cancelled placement must not
-- block a fresh one for the same company). Partial WHERE on the active set.
--   SELECT tenant_id, enrollment_id, company_name, start_date, count(*)
--     FROM public.industry_attachments
--     WHERE status NOT IN ('completed','rejected','cancelled')
--     GROUP BY 1,2,3,4 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS industry_attachments_active_placement_uniq
  ON public.industry_attachments (
    tenant_id,
    enrollment_id,
    company_name,
    start_date
  )
  WHERE status NOT IN ('completed', 'rejected', 'cancelled');

-- ── R86-04 activities/activity-participation capacity recount (MED) ─────────
-- Non-unique supporting index for the in-tx active-member count used to enforce
-- extra_curricular_activities.max_members. Does NOT change behaviour (the cap is
-- code-enforced inside a Serializable $transaction); it just keeps the recount
-- O(log n). The existing @@unique(activity_id, student_id, academic_year_id)
-- already prevents the same student enrolling twice — it does NOT bound the
-- per-activity total, which is why the in-tx recount exists.
CREATE INDEX IF NOT EXISTS activity_participation_active_count_idx
  ON public.activity_participation (activity_id, tenant_id)
  WHERE status = 'active';

-- ── R86-05 institution/club-memberships capacity recount (MED) ─────────────
-- Non-unique supporting index for the in-tx member count used to enforce
-- student_clubs.max_members. Behaviour is code-enforced inside a Serializable
-- $transaction; this index just keeps the recount cheap. The existing
-- @@unique(club_id, student_id, academic_year_id) does NOT bound the per-club
-- total, which is why the in-tx recount exists.
CREATE INDEX IF NOT EXISTS club_memberships_club_count_idx
  ON public.club_memberships (club_id, tenant_id);

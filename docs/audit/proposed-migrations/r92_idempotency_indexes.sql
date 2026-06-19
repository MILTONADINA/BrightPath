-- R92 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in
-- supabase/migrations/; a file there auto-applies on deploy). Makes the R92
-- application-level dedup guards race-proof (closes the read-then-insert TOCTOU
-- window). Each partial/total-unique index mirrors the tenant-scoped natural
-- key the service now checks with findFirst before create.
--
-- Each UNIQUE block has a pre-flight query that MUST return 0 rows before the
-- CREATE (existing duplicates have to be merged first or the index build fails).
-- COALESCE nullable key columns to a sentinel zero-UUID so two NULLs collide
-- (Postgres treats raw NULLs as distinct, which would defeat the dedup).

-- ── R92-04 reading_levels idempotency (MED) ────────────────────────────────
-- Service key: { tenant_id, student_id, assessment_date }. recordReadingAssess-
-- ment had no dedup, so a double-submit / offline replay stacked duplicate
-- assessment rows for the same student+date, skewing getReadingLevels and the
-- "latest level" reads. The create path now returns the existing row on a hit.
--   SELECT tenant_id, student_id, assessment_date, count(*)
--     FROM public.reading_levels
--     GROUP BY 1,2,3 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS reading_levels_tenant_student_date_uniq
  ON public.reading_levels (tenant_id, student_id, assessment_date);

-- ── R92-05 student_clubs idempotency (LOW) ─────────────────────────────────
-- Service key: { tenant_id, organization_id (NULL-coalesced), name }. createClub
-- had no dedup, so a double-submit / replay created duplicate identically-named
-- clubs in the same scope. The create path now returns the existing row on a hit
-- and persists organization_id so the key and the row agree. organization_id is
-- nullable; COALESCE to a sentinel zero-UUID so two NULL-org rows collide.
--   SELECT tenant_id,
--          COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'),
--          name,
--          count(*)
--     FROM public.student_clubs
--     GROUP BY 1,2,3 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS student_clubs_tenant_org_name_uniq
  ON public.student_clubs (
    tenant_id,
    COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'),
    name
  );

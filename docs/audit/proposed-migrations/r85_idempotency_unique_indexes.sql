-- R85 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in supabase/migrations/;
-- a file there auto-applies on deploy). Makes the four R85 application-level
-- dedup guards race-proof (closes the read-then-insert TOCTOU window). Each
-- index mirrors the tenant-scoped natural key the service now checks before
-- create; the partial WHERE keeps soft-deleted / inactive rows from colliding.
--
-- Each block has a pre-flight query that MUST return 0 rows before the CREATE
-- (existing duplicates have to be merged first or the index build fails).

-- ── R85-01 finance/fee-structures (HIGH) ───────────────────────────────────
-- Service key: { tenant_id, academic_year_id, grade_level_id (?? null), name,
-- category }. grade_level_id is nullable; COALESCE to the zero-UUID so two
-- "school-wide" (NULL grade) rows with the same name still collide. Partial on
-- is_active = true so a deactivated fee can be re-created.
--   SELECT tenant_id, academic_year_id,
--          COALESCE(grade_level_id, '00000000-0000-0000-0000-000000000000'),
--          name, category, count(*)
--     FROM public.fee_structures WHERE is_active = true
--     GROUP BY 1,2,3,4,5 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS fee_structures_natural_key_uniq
  ON public.fee_structures (
    tenant_id,
    academic_year_id,
    COALESCE(grade_level_id, '00000000-0000-0000-0000-000000000000'::uuid),
    name,
    category
  )
  WHERE is_active = true;

-- ── R85-02 library/resource-permissions (MED) ──────────────────────────────
-- Service key: { tenant_id, resource_type='shared_resource', resource_id,
-- permission, user_id (?? null) }. user_id is nullable (tenant-wide grant), so
-- COALESCE to the zero-UUID for the index. Service does an idempotent upsert
-- (refresh expires_at) on hit, so the index just enforces single-grant.
--   SELECT tenant_id, resource_type, resource_id, permission,
--          COALESCE(user_id, '00000000-0000-0000-0000-000000000000'), count(*)
--     FROM public.resource_permissions
--     WHERE resource_type = 'shared_resource'
--     GROUP BY 1,2,3,4,5 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS resource_permissions_grant_uniq
  ON public.resource_permissions (
    tenant_id,
    resource_type,
    resource_id,
    permission,
    COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE resource_type = 'shared_resource';

-- ── R85-03 hod/department-delegations (MED) ────────────────────────────────
-- Service key: { tenant_id, department_id, delegate_id, is_active=true }.
-- Partial on is_active = true so a revoked delegation doesn't block a re-grant.
--   SELECT tenant_id, department_id, delegate_id, count(*)
--     FROM public.department_delegations WHERE is_active = true
--     GROUP BY 1,2,3 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS department_delegations_one_active_uniq
  ON public.department_delegations (tenant_id, department_id, delegate_id)
  WHERE is_active = true;

-- ── R85-04 institution/prefect-duty-roster (LOW) ───────────────────────────
-- Service key: { tenant_id, prefect_id, duty_date, duty_type }. All four are
-- NOT NULL on the create path, so a plain (non-partial) unique index suffices.
--   SELECT tenant_id, prefect_id, duty_date, duty_type, count(*)
--     FROM public.prefect_duty_roster
--     GROUP BY 1,2,3,4 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS prefect_duty_roster_natural_key_uniq
  ON public.prefect_duty_roster (tenant_id, prefect_id, duty_date, duty_type);

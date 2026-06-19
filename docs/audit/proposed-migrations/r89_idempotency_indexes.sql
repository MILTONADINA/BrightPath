-- R89 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in
-- supabase/migrations/; a file there auto-applies on deploy). Makes the two
-- R89 application-level dedup guards race-proof (closes the read-then-insert
-- TOCTOU window). Each partial-unique index mirrors the tenant-scoped natural
-- key the service now checks before create.
--
-- Each UNIQUE block has a pre-flight query that MUST return 0 rows before the
-- CREATE (existing duplicates have to be merged first or the index build fails).

-- ── R89-01 misc/email-whitelist idempotency (MED) ──────────────────────────
-- Service key: { tenant_id, email_pattern }. The create path now upserts in
-- place (re-activates + refreshes the serialised metadata) on a hit, so at most
-- one row per (tenant_id, email_pattern) should ever exist — including inactive
-- ones, since remove() flips is_active=false rather than deleting. A plain
-- (non-partial) unique index therefore matches the service's natural key
-- exactly and stops a double-submit from stacking duplicate signup-allowlist
-- rows.
--   SELECT tenant_id, email_pattern, count(*)
--     FROM public.email_whitelist
--     GROUP BY 1,2 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS email_whitelist_tenant_email_uniq
  ON public.email_whitelist (tenant_id, email_pattern);

-- ── R89-02 misc/tvet-equipment idempotency (MED) ───────────────────────────
-- Service key: { tenant_id, asset_code }. asset_code is the physical-asset
-- natural key; the create path now returns the existing row on a hit rather
-- than inserting a second equipment record. tvet_equipment has no soft-delete
-- column (rows are hard records), so a plain (non-partial) unique index matches
-- the service's natural key exactly.
--   SELECT tenant_id, asset_code, count(*)
--     FROM public.tvet_equipment
--     GROUP BY 1,2 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS tvet_equipment_tenant_asset_code_uniq
  ON public.tvet_equipment (tenant_id, asset_code);

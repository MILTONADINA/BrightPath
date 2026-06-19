-- R87 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in
-- supabase/migrations/; a file there auto-applies on deploy). Makes the two
-- R87 application-level dedup guards race-proof (closes the read-then-insert
-- TOCTOU window). Each partial-unique index mirrors the tenant-scoped natural
-- key the service now checks before create; the partial WHERE keeps
-- terminal/inactive rows from colliding so a fresh request can be opened later.
--
-- Each UNIQUE block has a pre-flight query that MUST return 0 rows before the
-- CREATE (existing duplicates have to be merged first or the index build fails).

-- ── R87-01 owner/principal-transfer-requests idempotency (HIGH) ─────────────
-- Service key (as STORED): { tenant_id, from_principal_id } limited to the
-- 'pending' status. There is no school column on the request — the SOURCE is
-- the current principal (from_principal_id), so a double-submit must not open a
-- second competing pending approval for the same source. Partial WHERE on
-- status='pending' so a once-approved/rejected source can request again.
--   SELECT tenant_id, from_principal_id, count(*)
--     FROM public.principal_transfer_requests
--     WHERE status = 'pending'
--     GROUP BY 1,2 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS principal_transfer_requests_pending_source_uniq
  ON public.principal_transfer_requests (tenant_id, from_principal_id)
  WHERE status = 'pending';

-- ── R87-02 misc/ip-whitelist idempotency (LOW) ─────────────────────────────
-- Service key: { tenant_id, ip_address }. The create path now upserts in place
-- (re-activates + refreshes description/expires_at) on a hit, so at most one
-- row per (tenant_id, ip_address) should ever exist — including inactive ones,
-- since remove() flips is_active=false rather than deleting. A plain (non-
-- partial) unique index therefore matches the service's natural key exactly.
--   SELECT tenant_id, ip_address, count(*)
--     FROM public.ip_whitelist
--     GROUP BY 1,2 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS ip_whitelist_tenant_ip_uniq
  ON public.ip_whitelist (tenant_id, ip_address);

-- BP-REPORT-VIEW-001 (FIRST_SCHOOL_PORTAL_V1 list A row 43): version 1 of the
-- attendance-daily report projection, registered in the backend by
-- backend/src/reports/report-projection.definitions.ts. The report service
-- answers 404 for a registered projection until a version row is in force, so
-- this row is what lets GET /reports/attendance-daily answer.
--
-- report_projection_versions is the PLATFORM_CATALOGUE created by
-- 20261110124417_37_tenant_isolation.sql (definitions only, never tenant data;
-- RLS enabled, no client privilege). This file adds one definition row and
-- changes no table, policy or grant.
--
-- rule_version attendance-daily-r1: one row per attendance session in the
-- caller's granted schools; raw per-status counts of current marks (commit
-- mark superseded by the latest correction); UNMARKED excluded, never absent;
-- no attended rate (LB-07 open).
--
-- Forward recovery: a later migration inserts a superseding version with a
-- later effective_from; this row is never edited or deleted in place.
BEGIN;

INSERT INTO public.report_projection_versions (projection, version, rule_version, effective_from)
VALUES ('attendance-daily', '1', 'attendance-daily-r1', '2026-11-28T00:00:00Z')
ON CONFLICT (projection, version) DO NOTHING;

COMMIT;

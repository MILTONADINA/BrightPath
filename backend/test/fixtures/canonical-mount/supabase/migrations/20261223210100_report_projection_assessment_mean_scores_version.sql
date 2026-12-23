-- Feature 01 FR-020 (BP-REPORT-VIEW-001, journey J008 mean score): version 1
-- of the assessment-mean-scores report projection, registered in the backend by
-- backend/src/reports/report-projection.definitions.ts. The report service
-- answers 404 for a registered projection until a version row is in force, so
-- this row is what lets GET /reports/assessment-mean-scores answer.
--
-- report_projection_versions is the PLATFORM_CATALOGUE created by
-- 20261110124417_37_tenant_isolation.sql (definitions only, never tenant data;
-- RLS enabled, no client privilege). This file adds one definition row and
-- changes no table, policy or grant.
--
-- rule_version assessment-mean-scores-r1: one row per assessment and granted
-- school over currently published grades; arithmetic mean of entered values,
-- half-up to two decimals; no mean where maxima differ or nothing is entered;
-- no weighting, pass rate, rank or learner field.
--
-- Forward recovery: a later migration inserts a superseding version with a
-- later effective_from; this row is never edited or deleted in place.
BEGIN;

INSERT INTO public.report_projection_versions (projection, version, rule_version, effective_from)
VALUES ('assessment-mean-scores', '1', 'assessment-mean-scores-r1', '2026-12-23T00:00:00Z')
ON CONFLICT (projection, version) DO NOTHING;

COMMIT;

-- BP-OPS-SIGNAL-001, feature 55 "platform request telemetry" (J056, PROVISIONAL).
-- Additive only: one new table. No existing row is changed.
--
-- platform_request_telemetry: one row per tenant, UTC hour, method and route
-- template, holding counts and latency sums. No principal, address, parameter,
-- query or body is stored. Read only by the platform operator route.
--
-- Restore path: forward recovery. The rows are derived telemetry; an
-- owner-reviewed additive migration may drop the table with no business fact lost.
BEGIN;

CREATE TABLE IF NOT EXISTS public.platform_request_telemetry (
  tenant_id        uuid        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  bucket_start     timestamptz NOT NULL,
  method           text        NOT NULL CHECK (char_length(method) BETWEEN 1 AND 10),
  route            text        NOT NULL CHECK (char_length(route) BETWEEN 1 AND 300),
  request_count    bigint      NOT NULL CHECK (request_count >= 0),
  error_count      bigint      NOT NULL CHECK (error_count >= 0),
  latency_total_ms bigint      NOT NULL CHECK (latency_total_ms >= 0),
  latency_max_ms   integer     NOT NULL CHECK (latency_max_ms >= 0),
  CONSTRAINT platform_request_telemetry_pkey PRIMARY KEY (tenant_id, bucket_start, method, route)
);

CREATE INDEX IF NOT EXISTS platform_request_telemetry_bucket_idx
  ON public.platform_request_telemetry (bucket_start);

ALTER TABLE public.platform_request_telemetry ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS platform_request_telemetry_deny_direct ON public.platform_request_telemetry;
CREATE POLICY platform_request_telemetry_deny_direct ON public.platform_request_telemetry
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.platform_request_telemetry FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_request_telemetry TO service_role;

COMMIT;

-- J065 (feature 90 FR-030): one row per step a transcript request was moved,
-- holding the intent that moved it. Append only; no client role reads or writes.
-- Restore path: before use, drop the empty table; after, forward repair only.
BEGIN;
CREATE TABLE public.transcript_request_moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL REFERENCES public.transcript_requests(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  from_status text NOT NULL CHECK (from_status IN ('pending', 'processing', 'ready')),
  to_status text NOT NULL CHECK (to_status IN ('processing', 'ready', 'delivered', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_request_moves_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX transcript_request_moves_request_idx
  ON public.transcript_request_moves (tenant_id, request_id);
ALTER TABLE public.transcript_request_moves ENABLE ROW LEVEL SECURITY;
CREATE POLICY transcript_request_moves_deny_direct ON public.transcript_request_moves
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.transcript_request_moves FROM anon, authenticated;
GRANT SELECT, INSERT ON public.transcript_request_moves TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.transcript_request_moves FROM service_role;
COMMIT;

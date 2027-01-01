-- J067/J068 (feature 52 FR-022): a saved custom report is a dataset and field
-- keys from the server's closed catalogue, owned by its author and school. No
-- SQL or expression is stored. No client role reads or writes.
-- Restore path: before use, drop the empty table; after, forward repair only.
BEGIN;
CREATE TABLE public.custom_report_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  author_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  dataset text NOT NULL CHECK (dataset IN ('transcript_requests', 'departments')),
  fields text[] NOT NULL CHECK (cardinality(fields) BETWEEN 1 AND 12),
  status_filter text CHECK (status_filter IN ('pending', 'processing', 'ready', 'delivered', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT custom_report_definitions_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX custom_report_definitions_author_idx
  ON public.custom_report_definitions (tenant_id, organization_id, author_id, id);
ALTER TABLE public.custom_report_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY custom_report_definitions_deny_direct ON public.custom_report_definitions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.custom_report_definitions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.custom_report_definitions TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.custom_report_definitions FROM service_role;
COMMIT;

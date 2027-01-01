-- features/feature-52 FR-004 (b0101 messaging, P5-38): the lifecycle of one message
-- export. No file is stored: the row binds who asked, why, the scope, the frozen
-- source (message ids and content digests), limits, custody and expiry, and the
-- content is read again at each retrieval. Additive only; no row is seeded.
-- Forward recovery: leave the table and keep its routes refused.
BEGIN;

CREATE TABLE public.comm_message_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  conversation_id uuid NOT NULL,
  audience_ref uuid NOT NULL,
  requester_id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 10 AND 500),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  state text NOT NULL DEFAULT 'REQUESTED' CHECK (state IN ('REQUESTED', 'SNAPSHOT_BOUND',
    'GENERATING', 'READY', 'PARTIAL', 'FAILED', 'EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS', 'PURGED')),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  approved_by uuid,
  as_of timestamptz,
  message_ids uuid[] NOT NULL DEFAULT '{}',
  message_digests text[] NOT NULL DEFAULT '{}',
  artifact_digest text CHECK (artifact_digest ~ '^[0-9a-f]{64}$'),
  row_limit integer CHECK (row_limit > 0),
  data_classes text[] NOT NULL DEFAULT '{}',
  key_custody_ref text,
  format text NOT NULL DEFAULT 'json',
  format_version text NOT NULL DEFAULT '1',
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_message_exports_intent_key UNIQUE (tenant_id, requester_id, intent_id),
  CONSTRAINT comm_message_exports_two_people CHECK (approved_by IS NULL OR approved_by <> requester_id),
  CONSTRAINT comm_message_exports_bound CHECK (state NOT IN ('READY', 'PARTIAL') OR (
    approved_by IS NOT NULL AND as_of IS NOT NULL AND artifact_digest IS NOT NULL
    AND expires_at IS NOT NULL AND cardinality(data_classes) > 0 AND key_custody_ref IS NOT NULL)),
  CONSTRAINT comm_message_exports_school_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT comm_message_exports_conversation_fk FOREIGN KEY (conversation_id, tenant_id)
    REFERENCES public.conversations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT comm_message_exports_audience_fk FOREIGN KEY (audience_ref, tenant_id, organization_id)
    REFERENCES public.comm_dispatch_audiences(id, tenant_id, organization_id) ON DELETE RESTRICT
);
CREATE INDEX comm_message_exports_school_idx
  ON public.comm_message_exports (tenant_id, organization_id, created_at, id);

ALTER TABLE public.comm_message_exports ENABLE ROW LEVEL SECURITY;
CREATE POLICY comm_message_exports_deny_direct ON public.comm_message_exports
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.comm_message_exports FROM anon, authenticated;

COMMIT;

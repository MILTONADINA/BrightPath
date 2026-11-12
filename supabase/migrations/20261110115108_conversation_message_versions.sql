-- BP-COMMS-MESSAGE-LIFECYCLE-001 (features/feature-09 FR-006,
-- BP-COMMS-MESSAGE-LIFECYCLE-AC-001).
-- Editing or retracting a direct message appends the superseded content here as
-- a sanitized, versioned snapshot. Rows are append-only: the user-visible
-- message may change or disappear, but the attributable history it leaves
-- cannot be updated or deleted through the database.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conversation_message_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id         uuid NOT NULL REFERENCES public.conversation_messages(id) ON DELETE RESTRICT,
  version_no         integer NOT NULL CHECK (version_no >= 1),
  kind               text NOT NULL CHECK (kind IN ('edited', 'retracted')),
  content_sanitized  text NOT NULL CHECK (char_length(content_sanitized) <= 10000),
  sanitizer_version  integer NOT NULL CHECK (sanitizer_version >= 1),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversation_message_versions_message_version_key UNIQUE (message_id, version_no)
);

CREATE INDEX IF NOT EXISTS idx_conversation_message_versions_tenant_message
  ON public.conversation_message_versions (tenant_id, message_id, version_no DESC);

-- Append-only: a retained version can never be rewritten or removed.
CREATE OR REPLACE FUNCTION public.conversation_message_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conversation_message_versions is append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS conversation_message_versions_guard ON public.conversation_message_versions;
CREATE TRIGGER conversation_message_versions_guard
  BEFORE UPDATE OR DELETE ON public.conversation_message_versions
  FOR EACH ROW EXECUTE FUNCTION public.conversation_message_versions_guard();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and sender.
ALTER TABLE public.conversation_message_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conversation_message_versions_deny_direct ON public.conversation_message_versions;
CREATE POLICY conversation_message_versions_deny_direct ON public.conversation_message_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

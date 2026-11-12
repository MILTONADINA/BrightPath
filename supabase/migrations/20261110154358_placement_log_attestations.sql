-- FR-007 (feature-92-tvet-placement): versioned, attributable log attestations.
--
-- * attachment_logbooks.entry_version: every change to the attested content of
--   an entry bumps the version in the database, so an attestation can name the
--   exact entry version it signed. Application code cannot forge or skip a bump.
-- * placement_log_attestations: an immutable, attributable statement by a signer
--   on one exact entry version. It records the content digest the server
--   computed, the signer's authority snapshot at the time and the server time.
--   One attestation per (entry, version, signer, kind); UPDATE and DELETE are
--   blocked by trigger for every role, service_role included.

BEGIN;

ALTER TABLE public.attachment_logbooks
  ADD COLUMN IF NOT EXISTS entry_version integer NOT NULL DEFAULT 1 CHECK (entry_version >= 1);

CREATE OR REPLACE FUNCTION public.attachment_logbooks_bump_entry_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF (NEW.entry_date, NEW.week_number, NEW.hours_worked, NEW.activities_description,
      NEW.skills_learned, NEW.supervisor_comments, NEW.supervisor_signature_url)
     IS DISTINCT FROM
     (OLD.entry_date, OLD.week_number, OLD.hours_worked, OLD.activities_description,
      OLD.skills_learned, OLD.supervisor_comments, OLD.supervisor_signature_url) THEN
    NEW.entry_version := OLD.entry_version + 1;
  ELSE
    NEW.entry_version := OLD.entry_version;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attachment_logbooks_bump_entry_version ON public.attachment_logbooks;
CREATE TRIGGER attachment_logbooks_bump_entry_version
  BEFORE UPDATE ON public.attachment_logbooks
  FOR EACH ROW EXECUTE FUNCTION public.attachment_logbooks_bump_entry_version();

CREATE TABLE IF NOT EXISTS public.placement_log_attestations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  logbook_id uuid NOT NULL REFERENCES public.attachment_logbooks(id) ON DELETE RESTRICT,
  entry_version integer NOT NULL CHECK (entry_version >= 1),
  content_digest varchar(64) NOT NULL CHECK (content_digest ~ '^[0-9a-f]{64}$'),
  signer_id uuid NOT NULL,
  kind varchar(20) NOT NULL CHECK (kind IN ('learner', 'supervisor')),
  signer_authority_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  signature text NOT NULL CHECK (char_length(signature) BETWEEN 1 AND 256),
  intent_id varchar(128) NOT NULL,
  server_received_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_log_attestations_signer_key UNIQUE (tenant_id, logbook_id, entry_version, signer_id, kind),
  CONSTRAINT placement_log_attestations_intent_key UNIQUE (tenant_id, logbook_id, intent_id)
);

ALTER TABLE public.placement_log_attestations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_log_attestations_select_tenant" ON public.placement_log_attestations;
CREATE POLICY "placement_log_attestations_select_tenant" ON public.placement_log_attestations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_log_attestations_insert_tenant" ON public.placement_log_attestations;
CREATE POLICY "placement_log_attestations_insert_tenant" ON public.placement_log_attestations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE OR REPLACE FUNCTION public.placement_log_attestations_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'placement_log_attestations is append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_log_attestations_append_only ON public.placement_log_attestations;
CREATE TRIGGER placement_log_attestations_append_only
  BEFORE UPDATE OR DELETE ON public.placement_log_attestations
  FOR EACH ROW EXECUTE FUNCTION public.placement_log_attestations_append_only();

COMMIT;

-- features/feature-09 "Audience and quiet-hours policy lifecycles": the writer of
-- the signed school quiet-hours policy. A draft is held apart from
-- comm_quiet_hours_policies, which the dispatch worker reads; signing inserts
-- there. Additive only; no window is seeded and no row is rewritten or imported.
-- Forward recovery: leave the objects in place and suppress new drafting and
-- signing (the routes are refused until catalogued). A wrong signed version is
-- corrected by signing a newer one, never by editing. Removal needs a separately
-- reviewed forward migration after export and retention review.
BEGIN;

CREATE TABLE public.comm_quiet_hours_policy_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('sms', 'email', 'push', 'in_app')),
  version integer NOT NULL CHECK (version >= 1),
  window_kind text NOT NULL CHECK (window_kind IN ('none', 'daily')),
  start_minute integer CHECK (start_minute BETWEEN 0 AND 1439),
  end_minute integer CHECK (end_minute BETWEEN 0 AND 1439),
  timezone varchar(100) NOT NULL CHECK (char_length(timezone) BETWEEN 1 AND 100),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  drafted_by uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_quiet_hours_drafts_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT comm_quiet_hours_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT comm_quiet_hours_drafts_version_key UNIQUE (tenant_id, organization_id, channel, version),
  CONSTRAINT comm_quiet_hours_drafts_school_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT comm_quiet_hours_drafts_window_check CHECK (
    (window_kind = 'none' AND start_minute IS NULL AND end_minute IS NULL)
    OR (window_kind = 'daily' AND start_minute IS NOT NULL AND end_minute IS NOT NULL
        AND start_minute <> end_minute)
  ),
  CONSTRAINT comm_quiet_hours_drafts_interval_check CHECK (
    effective_to IS NULL OR effective_to > effective_from
  )
);

ALTER TABLE public.comm_quiet_hours_policies
  ADD COLUMN draft_id uuid,
  ADD COLUMN sign_reason text,
  ADD COLUMN sign_intent_id uuid,
  ADD CONSTRAINT comm_quiet_hours_policies_draft_key UNIQUE (draft_id),
  ADD CONSTRAINT comm_quiet_hours_policies_sign_intent_key UNIQUE (tenant_id, sign_intent_id),
  ADD CONSTRAINT comm_quiet_hours_policies_draft_fk FOREIGN KEY (draft_id, tenant_id, organization_id)
    REFERENCES public.comm_quiet_hours_policy_drafts(id, tenant_id, organization_id) ON DELETE RESTRICT,
  -- NOT VALID: rows that already exist are left as they are; every new row is the
  -- signature of a draft.
  ADD CONSTRAINT comm_quiet_hours_policies_signed_check CHECK (
    draft_id IS NOT NULL AND sign_intent_id IS NOT NULL
    AND char_length(btrim(coalesce(sign_reason, ''))) BETWEEN 1 AND 500
  ) NOT VALID;

CREATE FUNCTION public.comm_quiet_hours_signature_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  d public.comm_quiet_hours_policy_drafts%ROWTYPE;
BEGIN
  SELECT * INTO d FROM public.comm_quiet_hours_policy_drafts
    WHERE id = NEW.draft_id AND tenant_id = NEW.tenant_id
      AND organization_id = NEW.organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'COMM_QUIET_HOURS_SIGNATURE_WITHOUT_DRAFT';
  END IF;
  IF NEW.signed_off_by = d.drafted_by THEN
    RAISE EXCEPTION 'COMM_SELF_APPROVAL_REFUSED';
  END IF;
  IF NEW.channel <> d.channel OR NEW.version <> d.version
    OR NEW.window_kind <> d.window_kind
    OR NEW.start_minute IS DISTINCT FROM d.start_minute
    OR NEW.end_minute IS DISTINCT FROM d.end_minute
    OR NEW.timezone <> d.timezone
    OR NEW.effective_from <> d.effective_from
    OR NEW.effective_to IS DISTINCT FROM d.effective_to THEN
    RAISE EXCEPTION 'COMM_QUIET_HOURS_SIGNATURE_DIFFERS_FROM_DRAFT';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.comm_quiet_hours_policies p
     WHERE p.tenant_id = NEW.tenant_id AND p.organization_id = NEW.organization_id
       AND p.channel = NEW.channel AND p.version >= NEW.version
  ) THEN
    RAISE EXCEPTION 'COMM_QUIET_HOURS_STALE_VERSION';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER comm_quiet_hours_policies_signature BEFORE INSERT ON public.comm_quiet_hours_policies
  FOR EACH ROW EXECUTE FUNCTION public.comm_quiet_hours_signature_guard();

CREATE FUNCTION public.comm_quiet_hours_append_only() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'COMM_QUIET_HOURS_APPEND_ONLY';
END;
$$;
CREATE TRIGGER comm_quiet_hours_policies_immutable BEFORE UPDATE OR DELETE ON public.comm_quiet_hours_policies
  FOR EACH ROW EXECUTE FUNCTION public.comm_quiet_hours_append_only();
CREATE TRIGGER comm_quiet_hours_policy_drafts_immutable BEFORE UPDATE OR DELETE ON public.comm_quiet_hours_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.comm_quiet_hours_append_only();

ALTER TABLE public.comm_quiet_hours_policy_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY comm_quiet_hours_policy_drafts_deny_direct ON public.comm_quiet_hours_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.comm_quiet_hours_policy_drafts FROM anon, authenticated;
REVOKE ALL ON public.comm_quiet_hours_policies FROM anon, authenticated;

COMMIT;

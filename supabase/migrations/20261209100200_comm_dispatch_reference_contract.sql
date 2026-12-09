-- Feature 09 FR-023 / BP-BLUEPRINT-0301-R02-AC-001, BP-BLUEPRINT-0478-R04-AC-001.
-- Backend-only immutable audience definitions. A definition creates no capability;
-- every acceptance checks the sender, conversation, school, purpose and live links.
-- No prototype data is imported and no channel/profile is activated.
-- Recovery: leave additive objects in place and suppress new acceptance. Any removal
-- requires a separately reviewed forward migration after export/retention review.
BEGIN;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_id_tenant_key UNIQUE (id, tenant_id);
ALTER TABLE public.comm_recipient_relationships ADD CONSTRAINT comm_recipient_relationships_id_tenant_key UNIQUE (id, tenant_id);
CREATE TABLE public.comm_dispatch_audiences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  sender_principal_id uuid NOT NULL,
  conversation_id uuid NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('guardian_messaging', 'payer_notices', 'pickup_coordination')),
  locale text NOT NULL CHECK (char_length(locale) BETWEEN 1 AND 35),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_dispatch_audiences_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT comm_dispatch_audiences_school_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT comm_dispatch_audiences_conversation_fk FOREIGN KEY (conversation_id, tenant_id)
    REFERENCES public.conversations(id, tenant_id) ON DELETE RESTRICT
);
CREATE TABLE public.comm_dispatch_audience_members (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  audience_id uuid NOT NULL,
  recipient_relationship_id uuid NOT NULL,
  PRIMARY KEY (audience_id, recipient_relationship_id),
  CONSTRAINT comm_dispatch_audience_members_scope_fk FOREIGN KEY (audience_id, tenant_id, organization_id)
    REFERENCES public.comm_dispatch_audiences(id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT comm_dispatch_audience_members_relationship_fk FOREIGN KEY (recipient_relationship_id, tenant_id)
    REFERENCES public.comm_recipient_relationships(id, tenant_id) ON DELETE RESTRICT
);
ALTER TABLE public.comm_dispatch_audiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comm_dispatch_audience_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX comm_dispatch_audiences_school_idx ON public.comm_dispatch_audiences (tenant_id, organization_id, sender_principal_id);
CREATE INDEX comm_dispatch_audience_members_school_idx ON public.comm_dispatch_audience_members (tenant_id, organization_id, audience_id);
CREATE POLICY comm_dispatch_audiences_deny_direct ON public.comm_dispatch_audiences
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY comm_dispatch_audience_members_deny_direct ON public.comm_dispatch_audience_members
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.comm_messages
  ADD COLUMN conversation_id uuid REFERENCES public.conversations(id) ON DELETE RESTRICT,
  ADD COLUMN audience_ref uuid,
  ADD COLUMN locale text,
  ADD CONSTRAINT comm_messages_tenant_intent_key UNIQUE (tenant_id, intent_id),
  ADD CONSTRAINT comm_messages_audience_scope_fk FOREIGN KEY (audience_ref, tenant_id, organization_id)
    REFERENCES public.comm_dispatch_audiences(id, tenant_id, organization_id) ON DELETE RESTRICT;
CREATE FUNCTION public.comm_dispatch_definition_immutable() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Communication audience definitions are immutable';
END;
$$;
CREATE TRIGGER comm_dispatch_audiences_immutable BEFORE UPDATE OR DELETE ON public.comm_dispatch_audiences
  FOR EACH ROW EXECUTE FUNCTION public.comm_dispatch_definition_immutable();
CREATE TRIGGER comm_dispatch_audience_members_immutable BEFORE UPDATE OR DELETE ON public.comm_dispatch_audience_members
  FOR EACH ROW EXECUTE FUNCTION public.comm_dispatch_definition_immutable();
REVOKE ALL ON public.comm_dispatch_audiences, public.comm_dispatch_audience_members FROM anon, authenticated;
COMMIT;

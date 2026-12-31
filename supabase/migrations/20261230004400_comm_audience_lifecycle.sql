-- features/feature-09 "Audience and quiet-hours policy lifecycles": the writer of
-- the purpose-bound dispatch audience. A draft is held apart from the published
-- definition the dispatch reads; publishing inserts that definition. Additive only;
-- no row is seeded, rewritten or imported.
-- Forward recovery: leave the objects in place and suppress new drafting and
-- publication (the routes are refused until catalogued). Removal needs a separately
-- reviewed forward migration after export and retention review.
BEGIN;

CREATE TABLE public.comm_audience_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  series_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  drafted_by uuid NOT NULL,
  conversation_id uuid NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('guardian_messaging', 'payer_notices', 'pickup_coordination')),
  locale text NOT NULL CHECK (char_length(locale) BETWEEN 1 AND 35),
  supersedes_audience_id uuid,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_audience_drafts_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT comm_audience_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT comm_audience_drafts_version_key UNIQUE (tenant_id, organization_id, series_id, version),
  CONSTRAINT comm_audience_drafts_school_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT comm_audience_drafts_conversation_fk FOREIGN KEY (conversation_id, tenant_id)
    REFERENCES public.conversations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT comm_audience_drafts_supersedes_fk FOREIGN KEY (supersedes_audience_id, tenant_id, organization_id)
    REFERENCES public.comm_dispatch_audiences(id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE TABLE public.comm_audience_draft_members (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  draft_id uuid NOT NULL,
  recipient_relationship_id uuid NOT NULL,
  PRIMARY KEY (draft_id, recipient_relationship_id),
  CONSTRAINT comm_audience_draft_members_scope_fk FOREIGN KEY (draft_id, tenant_id, organization_id)
    REFERENCES public.comm_audience_drafts(id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT comm_audience_draft_members_relationship_fk FOREIGN KEY (recipient_relationship_id, tenant_id)
    REFERENCES public.comm_recipient_relationships(id, tenant_id) ON DELETE RESTRICT
);
CREATE INDEX comm_audience_draft_members_school_idx
  ON public.comm_audience_draft_members (tenant_id, organization_id, draft_id);

ALTER TABLE public.comm_dispatch_audiences
  ADD COLUMN draft_id uuid,
  ADD COLUMN series_id uuid,
  ADD COLUMN version integer,
  ADD COLUMN published_by uuid,
  ADD COLUMN publish_reason text,
  ADD COLUMN publish_intent_id uuid,
  ADD COLUMN supersedes_audience_id uuid,
  ADD CONSTRAINT comm_dispatch_audiences_draft_key UNIQUE (draft_id),
  ADD CONSTRAINT comm_dispatch_audiences_successor_key UNIQUE (supersedes_audience_id),
  ADD CONSTRAINT comm_dispatch_audiences_publish_intent_key UNIQUE (tenant_id, publish_intent_id),
  ADD CONSTRAINT comm_dispatch_audiences_draft_fk FOREIGN KEY (draft_id, tenant_id, organization_id)
    REFERENCES public.comm_audience_drafts(id, tenant_id, organization_id) ON DELETE RESTRICT,
  ADD CONSTRAINT comm_dispatch_audiences_supersedes_fk FOREIGN KEY (supersedes_audience_id, tenant_id, organization_id)
    REFERENCES public.comm_dispatch_audiences(id, tenant_id, organization_id) ON DELETE RESTRICT,
  -- NOT VALID: rows that already exist are left as they are; every new row is a
  -- publication of a draft.
  ADD CONSTRAINT comm_dispatch_audiences_published_check CHECK (
    draft_id IS NOT NULL AND series_id IS NOT NULL AND version IS NOT NULL
    AND published_by IS NOT NULL AND publish_intent_id IS NOT NULL
    AND char_length(btrim(coalesce(publish_reason, ''))) BETWEEN 1 AND 500
  ) NOT VALID;

CREATE FUNCTION public.comm_audience_publication_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  d public.comm_audience_drafts%ROWTYPE;
BEGIN
  SELECT * INTO d FROM public.comm_audience_drafts
    WHERE id = NEW.draft_id AND tenant_id = NEW.tenant_id
      AND organization_id = NEW.organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'COMM_AUDIENCE_PUBLICATION_WITHOUT_DRAFT';
  END IF;
  IF NEW.published_by = d.drafted_by THEN
    RAISE EXCEPTION 'COMM_SELF_APPROVAL_REFUSED';
  END IF;
  IF NEW.sender_principal_id <> d.drafted_by
    OR NEW.conversation_id <> d.conversation_id
    OR NEW.purpose <> d.purpose OR NEW.locale <> d.locale
    OR NEW.series_id <> d.series_id OR NEW.version <> d.version
    OR NEW.supersedes_audience_id IS DISTINCT FROM d.supersedes_audience_id THEN
    RAISE EXCEPTION 'COMM_AUDIENCE_PUBLICATION_DIFFERS_FROM_DRAFT';
  END IF;
  IF NEW.supersedes_audience_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.comm_dispatch_audiences p
     WHERE p.id = NEW.supersedes_audience_id AND p.series_id = NEW.series_id
       AND p.purpose = NEW.purpose AND p.version < NEW.version
  ) THEN
    RAISE EXCEPTION 'COMM_AUDIENCE_SUPERSEDES_ANOTHER_SERIES';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER comm_dispatch_audiences_publication BEFORE INSERT ON public.comm_dispatch_audiences
  FOR EACH ROW EXECUTE FUNCTION public.comm_audience_publication_guard();

-- A published audience holds only members its approved draft held.
CREATE FUNCTION public.comm_audience_member_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.comm_dispatch_audiences a
      JOIN public.comm_audience_draft_members m ON m.draft_id = a.draft_id
     WHERE a.id = NEW.audience_id AND a.tenant_id = NEW.tenant_id
       AND m.recipient_relationship_id = NEW.recipient_relationship_id
  ) THEN
    RAISE EXCEPTION 'COMM_AUDIENCE_MEMBER_NOT_IN_DRAFT';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER comm_dispatch_audience_members_draft BEFORE INSERT ON public.comm_dispatch_audience_members
  FOR EACH ROW EXECUTE FUNCTION public.comm_audience_member_guard();

-- A published draft takes no further member.
CREATE FUNCTION public.comm_audience_draft_closed_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.comm_dispatch_audiences WHERE draft_id = NEW.draft_id) THEN
    RAISE EXCEPTION 'COMM_AUDIENCE_ALREADY_PUBLISHED';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER comm_audience_draft_members_closed BEFORE INSERT ON public.comm_audience_draft_members
  FOR EACH ROW EXECUTE FUNCTION public.comm_audience_draft_closed_guard();

CREATE TRIGGER comm_audience_drafts_immutable BEFORE UPDATE OR DELETE ON public.comm_audience_drafts
  FOR EACH ROW EXECUTE FUNCTION public.comm_dispatch_definition_immutable();
CREATE TRIGGER comm_audience_draft_members_immutable BEFORE UPDATE OR DELETE ON public.comm_audience_draft_members
  FOR EACH ROW EXECUTE FUNCTION public.comm_dispatch_definition_immutable();

ALTER TABLE public.comm_audience_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comm_audience_draft_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY comm_audience_drafts_deny_direct ON public.comm_audience_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY comm_audience_draft_members_deny_direct ON public.comm_audience_draft_members
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.comm_audience_drafts, public.comm_audience_draft_members FROM anon, authenticated;

COMMIT;
